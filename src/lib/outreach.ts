import { createHmac, randomBytes } from "node:crypto";
import { RequestError } from "./api";
import { submitEmail } from "./resend";
import {
  saveFollowUps,
  scheduleFollowUps,
  stopFollowUps,
  claimFollowUp,
  recordFollowUp,
  reconcileFollowUps,
} from "./follow-ups";
import { digest, insertInvite } from "./launch";
import { sqlDB } from "./pg";
import {
  invitationPayload,
  makeInvitation,
  type MailPreview,
} from "./invite-email";
import { invitationCopy } from "./recruitment";
import type { TransactionSql } from "postgres";

const mailerReady = () =>
  !!(
    process.env.HAG_INVITE_SECRET &&
    process.env.HAG_RECRUITING_ADDRESS &&
    process.env.RESEND_API_KEY
  );
function promo(id: string) {
  const secret = process.env.HAG_INVITE_SECRET;
  if (!secret)
    throw new RequestError("Invitation signing is not configured.", 503);
  return (
    "HAG-" +
    createHmac("sha256", secret)
      .update("recruit:" + id)
      .digest("hex")
      .slice(0, 12)
      .toUpperCase()
  );
}
export async function pipeline() {
  const db = sqlDB();
  const rows =
    await db`select p.id,p.business,p.contact,p.email,p.city,p.notes,p.follow_up::text,p.permission,p.consent_at,p.unsubscribed_at,
 o.id as outreach_id,o.subject,o.intro,o.sent_at,o.signup_at,o.state,i.canceled,i.expires<=now() as expired,i.used_at,i.redeemed is not null as started,
 f.enabled as "autoFollowUps",coalesce(f.jobs,'[]'::json) as "followUps",
 d.published,(d.paid and d.status='active') as paid,
 exists(select 1 from hag.members where email=p.email) as joined,
 exists(select 1 from hag.invites a where a.email=p.email and not a.canceled and (a.expires>now() or a.redeemed is not null)) as active_code
 from hag.prospects p left join lateral(select * from hag.outreach where prospect=p.id order by created_at desc limit 1)o on true
 left join hag.invites i on i.code_hash=o.code_hash
 left join lateral (
   select bool_or(m.state<>'off') as enabled,
     json_agg(json_build_object('kind',m.kind,'state',m.state,'due',m.due,'completed',m.completed) order by m.kind)
       filter (where m.state not in ('draft','off') and o.sent_at is not null) as jobs
   from hag.mail m where m.id in ('invite-follow-up-1-'||o.id,'invite-follow-up-2-'||o.id)
 ) f on true
 left join hag.directory d on d.id=coalesce(i.redeemed,o.signup_uid)
 order by p.updated_at desc`;
  return { rows, configured: mailerReady() };
}
async function recipient(tx: TransactionSql, id: string) {
  const [p] = await tx`select * from hag.prospects where id=${id} for update`;
  if (!p || !p.permission || !p.consent_at || p.unsubscribed_at)
    throw new RequestError(
      "This supplier needs to request an invitation first.",
      409,
    );
  if ((await tx`select 1 from hag.members where email=${p.email}`).length)
    throw new RequestError(
      "This supplier already has an account. Check Suppliers before inviting again.",
      409,
    );
  return p;
}
async function message(
  tx: TransactionSql,
  id: string,
  contact: string,
  resend = false,
  step?: 1 | 2,
) {
  const [row] =
    await tx`select p.email,p.business,p.city,p.contact,p.optout,p.unsubscribed_at,o.state,o.subject,o.intro,o.sent_at,o.signup_at,o.signup_uid,i.expires,i.code_hash,
 (i.expires at time zone 'America/Chicago')::date-(now() at time zone 'America/Chicago')::date as days_left,
 exists(select 1 from hag.mail m where m.id='invite-follow-up-1-'||o.id and m.state='draft') as follow_ups
 from hag.outreach o join hag.prospects p on p.id=o.prospect join hag.invites i on i.code_hash=o.code_hash and i.email=p.email
 where o.id=${id} and o.prospect=${contact} and not i.canceled and i.expires>now() and i.redeemed is null and i.used_at is null for update of i,o`;
  if (!row || row.unsubscribed_at || row.signup_at || row.signup_uid)
    throw new RequestError(
      "This code is no longer available. Refresh the list.",
      409,
    );
  if (
    step
      ? !row.sent_at
      : (row.state === "sent") !== resend || (resend && !row.sent_at)
  )
    throw new RequestError(
      "Invitation status changed. Refresh the list before sending.",
      409,
    );
  if (!mailerReady())
    throw new RequestError("Recruitment email isn’t configured.", 503);
  const code = promo(id);
  if (digest(code) !== row.code_hash)
    throw new RequestError(
      "Revoke this draft code and generate a new invitation.",
      409,
    );
  const recipient = {
    business: row.business,
    contact: row.contact,
    city: row.city,
  };
  // A fresh resend uses the current template and contact details, even for old invites.
  const copy = resend
    ? invitationCopy(recipient)
    : { subject: row.subject, intro: row.intro };
  const mail = makeInvitation({
    ...recipient,
    ...copy,
    id,
    code,
    email: row.email,
    expires: row.expires,
    followUp: step ? { step, daysLeft: row.days_left } : undefined,
    optout: row.optout,
    address: process.env.HAG_RECRUITING_ADDRESS!,
  });
  // Bind a confirmation to the last successful delivery. A stale preview can
  // never authorize an additional delivery, even when the body is identical.
  const previous = row.sent_at ? new Date(row.sent_at).toISOString() : null;
  const preview: MailPreview = {
    ...mail,
    id,
    resend,
    followUps: row.follow_ups,
    fingerprint: digest(
      JSON.stringify([previous, row.follow_ups, invitationPayload(mail)]),
    ),
  };
  const key = "recruit-" + id + (previous ? "-resend-" + previous : "");
  return { preview, key, copy };
}
export async function draft(
  actor: string,
  contact: string,
  subject: string,
  intro: string,
  followUps = true,
) {
  return sqlDB().begin(async (tx) => {
    const p = await recipient(tx, contact);
    const [last] =
      await tx`select o.*,i.canceled,i.expires>now() as valid,i.redeemed from hag.outreach o join hag.invites i on i.code_hash=o.code_hash where o.prospect=${contact} order by o.created_at desc limit 1`;
    let id = last?.id;
    if (!last || last.canceled || (!last.valid && !last.redeemed)) {
      id = randomBytes(16).toString("hex");
      const code = promo(id);
      await insertInvite(tx, actor, p.email, code);
      await tx`insert into hag.outreach(id,prospect,code_hash,subject,intro,actor) values(${id},${contact},${digest(code)},${subject},${intro},${actor})`;
    } else if (last.state === "draft" && !last.redeemed) {
      await tx`update hag.outreach set subject=${subject},intro=${intro} where id=${id}`;
    } else if (last.state === "sent" || last.redeemed)
      throw new RequestError(
        "This invitation has already been sent or used.",
        409,
      );
    if (id !== last?.id || last.state === "draft")
      await saveFollowUps(tx, id, followUps);
    await tx`update hag.prospects set updated_at=now() where id=${contact}`;
    return (await message(tx, id, contact)).preview;
  });
}
export async function previewResend(contact: string, id: string) {
  return sqlDB().begin(async (tx) => {
    await recipient(tx, contact);
    return (await message(tx, id, contact, true)).preview;
  });
}
export async function dispatch(
  actor: string,
  contact: string,
  id: string,
  fingerprint: string,
  resend = false,
) {
  const db = sqlDB();
  const { preview: mail, key } = await db.begin(async (tx) => {
    await recipient(tx, contact);
    const { preview, key, copy } = await message(tx, id, contact, resend);
    if (preview.fingerprint !== fingerprint)
      throw new RequestError(
        "The message changed. Review the latest preview first.",
        409,
      );
    // Retry an ambiguous network result only inside Resend’s idempotency window.
    const lock =
      await tx`update hag.outreach set state='sending',first_attempt=case when state='sent' then now() else coalesce(first_attempt,now()) end,actor=${actor},subject=${copy.subject},intro=${copy.intro}
    where id=${id} and prospect=${contact} and ((state='sent' and ${resend}) or state='draft' or (state in ('failed','uncertain','sending') and (state<>'sending' or first_attempt<now()-interval '1 minute') and first_attempt>now()-interval '23 hours'))
    returning id`;
    if (!lock.length)
      throw new RequestError(
        "Already sent or outside the safe retry window. Check Resend before trying again.",
        409,
      );
    return { preview, key };
  });
  const { state, providerId } = await submitEmail(key, invitationPayload(mail));
  const result = await db.begin(async (tx) => {
    const [accepted] =
      await tx`update hag.outreach set state=${state},provider_id=${providerId},sent_at=case when ${state}::text='sent' then clock_timestamp() else sent_at end where id=${id} and state='sending' returning sent_at`;
    if (accepted && state === "sent" && mail.followUps)
      await scheduleFollowUps(tx, id);
    return accepted;
  });
  if (state !== "sent")
    throw new RequestError(
      state === "failed"
        ? "Resend rejected this email. Review your settings and retry."
        : "Delivery is unconfirmed. Check Resend before retrying the same invitation.",
      503,
    );
  return { sent: true, sent_at: result?.sent_at };
}
// Claim one delivery at a time so a timeout cannot strand a batch. Recheck
// consent, membership and the original invitation just before submission.
export async function flushFollowUps(deadline = Date.now() + 40000) {
  if (!mailerReady()) return 0;
  await reconcileFollowUps();
  const db = sqlDB();
  let processed = 0;
  while (Date.now() < deadline && processed < 100) {
    const job = await claimFollowUp();
    if (!job) break;
    processed++;
    const step = job.kind === "invite-follow-up-1" ? 1 : 2;
    let payload;
    try {
      payload = await db.begin(async (tx) => {
        const [invitation] =
          await tx`select prospect from hag.outreach where id=${job.recipient_id}`;
        if (!invitation) return null;
        await recipient(tx, invitation.prospect);
        const { preview } = await message(
          tx,
          job.recipient_id,
          invitation.prospect,
          false,
          step,
        );
        return invitationPayload(preview);
      });
    } catch (e) {
      await recordFollowUp(
        job.id,
        e instanceof RequestError && e.status === 409 ? "canceled" : "failed",
      );
      continue;
    }
    if (!payload) {
      await recordFollowUp(job.id, "canceled");
      continue;
    }
    const result = await submitEmail(job.id, payload);
    await recordFollowUp(job.id, result.state);
    // Leave headroom for other traffic on the shared sending account.
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return processed;
}
export async function attributeSignup(
  uid: string,
  email: string,
  ref: string,
  code: string,
) {
  const db = sqlDB();
  await db`update hag.outreach o set signup_uid=${uid},signup_at=now() from hag.prospects p,hag.invites i,hag.members m
 where o.id=${ref} and o.prospect=p.id and o.code_hash=i.code_hash and o.code_hash=${digest(code.toUpperCase())} and p.email=${email}
 and m.id=${uid} and m.email=p.email and m.joined_at>=least(o.first_attempt,o.sent_at) and (o.sent_at is not null or o.state in ('sending','uncertain')) and o.signup_uid is null`;
}
export async function optOut(token: string) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token))
    return false;
  const rows =
    await sqlDB()`update hag.prospects set unsubscribed_at=coalesce(unsubscribed_at,now()),follow_up=null where optout=${token}::uuid returning id`;
  if (rows.length) await stopFollowUps(sqlDB(), { contact: rows[0].id });
  return !!rows.length;
}
