import { createHmac, randomBytes } from "node:crypto";
import { RequestError } from "./api";
import { digest, insertInvite } from "./launch";
import { sqlDB } from "./pg";
import { makeInvitation, type MailPreview } from "./recruitment";
import type { Plan } from "./plans";
import type { TransactionSql } from "postgres";

const mailerReady = () =>
  !!(
    process.env.HAG_INVITE_SECRET &&
    process.env.HAG_RECRUITING_ADDRESS &&
    process.env.RESEND_API_KEY &&
    process.env.INQUIRY_FROM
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
 o.id as outreach_id,o.subject,o.intro,o.sent_at,o.signup_at,o.state,i.plan,i.canceled,i.expires<=now() as expired,i.used_at,i.redeemed is not null as started,
 d.published,(d.paid and d.status='active') as paid,
 exists(select 1 from hag.members where email=p.email) as joined,
 exists(select 1 from hag.invites a where a.email=p.email and not a.canceled and (a.expires>now() or a.redeemed is not null)) as active_code
 from hag.prospects p left join lateral(select * from hag.outreach where prospect=p.id order by created_at desc limit 1)o on true
 left join hag.invites i on i.code_hash=o.code_hash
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
async function message(tx: TransactionSql, id: string): Promise<MailPreview> {
  const [row] =
    await tx`select p.email,p.optout,p.unsubscribed_at,o.state,o.subject,o.intro,i.plan,i.expires,i.code_hash
 from hag.outreach o join hag.prospects p on p.id=o.prospect join hag.invites i on i.code_hash=o.code_hash and i.email=p.email
 where o.id=${id} and not i.canceled and i.expires>now() and i.redeemed is null and i.used_at is null for update of i,o`;
  if (!row || row.unsubscribed_at)
    throw new RequestError(
      "This code is no longer available. Refresh the list.",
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
  const mail = makeInvitation({
    id,
    code,
    subject: row.subject,
    intro: row.intro,
    email: row.email,
    plan: row.plan,
    expires: row.expires,
    optout: row.optout,
    address: process.env.HAG_RECRUITING_ADDRESS!,
  });
  const from =
    "David at HomeAwayGear <" +
    process.env.INQUIRY_FROM!.replace(/^.*<([^>]+)>$/, "$1") +
    ">";
  return {
    ...mail,
    id,
    from,
    fingerprint: digest(JSON.stringify([from, mail])),
  };
}
export async function draft(
  actor: string,
  contact: string,
  plan: Plan,
  subject: string,
  intro: string,
) {
  return sqlDB().begin(async (tx) => {
    const p = await recipient(tx, contact);
    const [last] =
      await tx`select o.*,i.plan,i.canceled,i.expires>now() as valid,i.redeemed from hag.outreach o join hag.invites i on i.code_hash=o.code_hash where o.prospect=${contact} order by o.created_at desc limit 1`;
    let id = last?.id;
    if (!last || last.canceled || (!last.valid && !last.redeemed)) {
      id = randomBytes(16).toString("hex");
      const code = promo(id);
      await insertInvite(tx, actor, p.email, plan, code);
      await tx`insert into hag.outreach(id,prospect,code_hash,subject,intro,actor) values(${id},${contact},${digest(code)},${subject},${intro},${actor})`;
    } else if (last.state === "draft" && !last.redeemed) {
      await tx`update hag.invites set plan=${plan} where code_hash=${last.code_hash} and not canceled and redeemed is null`;
      await tx`update hag.outreach set subject=${subject},intro=${intro} where id=${id}`;
    } else if (last.state === "sent" || last.redeemed)
      throw new RequestError(
        "This invitation has already been sent or used.",
        409,
      );
    await tx`update hag.prospects set updated_at=now() where id=${contact}`;
    return message(tx, id);
  });
}
export async function dispatch(
  actor: string,
  contact: string,
  id: string,
  fingerprint: string,
) {
  const db = sqlDB();
  const mail = await db.begin(async (tx) => {
    await recipient(tx, contact);
    const preview = await message(tx, id);
    if (preview.fingerprint !== fingerprint)
      throw new RequestError(
        "The message changed. Review the latest preview first.",
        409,
      );
    // Retry an ambiguous network result only inside Resend’s idempotency window.
    const lock =
      await tx`update hag.outreach set state='sending',first_attempt=coalesce(first_attempt,now()),actor=${actor}
    where id=${id} and prospect=${contact} and (state='draft' or (state in ('failed','uncertain','sending') and (state<>'sending' or first_attempt<now()-interval '1 minute') and first_attempt>now()-interval '23 hours'))
    returning id`;
    if (!lock.length)
      throw new RequestError(
        "Already sent or outside the safe retry window. Check Resend before trying again.",
        409,
      );
    return preview;
  });
  let providerId: string | null = null,
    state = "uncertain";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "recruit-" + id,
      },
      body: JSON.stringify({
        from: mail.from,
        to: [mail.to],
        reply_to: mail.reply,
        subject: mail.subject,
        text: mail.text,
        headers: {
          "List-Unsubscribe": "<" + mail.unsubscribe + ">",
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });
    if (response.ok) {
      const result = await response.json();
      if (typeof result.id === "string") {
        providerId = result.id;
        state = "sent";
      }
    } else if (response.status < 500 && response.status !== 409)
      state = "failed";
  } catch {
    /* Timeouts may happen after acceptance. Preserve the same key for retry. */
  }
  await db`update hag.outreach set state=${state},provider_id=${providerId},sent_at=case when ${state}::text='sent' then now() else null end where id=${id} and state<>'sent'`;
  if (state !== "sent")
    throw new RequestError(
      state === "failed"
        ? "Resend rejected this email. Review your settings and retry."
        : "Delivery is unconfirmed. Check Resend before retrying the same invitation.",
      503,
    );
  return { sent: true };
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
 and m.id=${uid} and m.email=p.email and m.joined_at>=o.first_attempt and o.state in ('sent','sending','uncertain') and o.signup_uid is null`;
}
export async function optOut(token: string) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token))
    return false;
  const rows =
    await sqlDB()`update hag.prospects set unsubscribed_at=coalesce(unsubscribed_at,now()),follow_up=null where optout=${token}::uuid returning id`;
  return !!rows.length;
}
