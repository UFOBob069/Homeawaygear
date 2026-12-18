import { sqlDB } from "./pg";
import type { TransactionSql } from "postgres";

// Follow-up recipient_id points at an outreach record. That keeps the two
// deliveries tied to one code, even if the supplier receives another offer later.
export async function saveFollowUps(
  tx: TransactionSql,
  id: string,
  enabled: boolean,
) {
  const state = enabled ? "draft" : "off";
  await tx`insert into hag.mail(id,kind,recipient_id,state)
    values (${"invite-follow-up-1-" + id},'invite-follow-up-1',${id},${state}),
           (${"invite-follow-up-2-" + id},'invite-follow-up-2',${id},${state})
    on conflict(id) do update set state=excluded.state
    where hag.mail.state in ('draft','off')`;
}

// Anchor both calendar dates to the first accepted invite, at the daily
// 13:00 UTC mail run. Resends can't restart an existing sequence.
export async function scheduleFollowUps(tx: TransactionSql, id: string) {
  await tx`with dates as (
    select m.id, i.expires,
      ((o.sent_at at time zone 'America/Chicago')::date +
        case m.kind when 'invite-follow-up-1' then 10 else 20 end
        + time '13:00') at time zone 'UTC' as due
    from hag.mail m join hag.outreach o on m.recipient_id=o.id
    join hag.invites i on i.code_hash=o.code_hash
    where o.id=${id} and o.sent_at is not null and m.state='draft'
      and m.kind in ('invite-follow-up-1','invite-follow-up-2')
  ) update hag.mail m set due=d.due,
      state=case when d.due>=d.expires then 'canceled' else 'scheduled' end,
      completed=case when d.due>=d.expires then now() end
    from dates d where d.id=m.id and m.state='draft'`;
}

export async function stopFollowUps(
  db: TransactionSql | ReturnType<typeof sqlDB>,
  by: { email: string } | { contact: string } | { codeHash: string },
) {
  await db`update hag.mail m set state='canceled',completed=now()
    from hag.outreach o join hag.prospects p on p.id=o.prospect
    where m.recipient_id=o.id and m.kind in ('invite-follow-up-1','invite-follow-up-2')
    and m.state in ('draft','scheduled')
    and ${"email" in by ? db`p.email=${by.email}` : "contact" in by ? db`p.id=${by.contact}` : db`o.code_hash=${by.codeHash}`}`;
}

// Close stale or suppressed jobs even if an earlier cancellation request
// was interrupted. Never replay an ambiguous provider acceptance the next day.
export async function reconcileFollowUps() {
  const db = sqlDB();
  await db`update hag.mail m set state='uncertain',completed=now()
    where m.kind in ('invite-follow-up-1','invite-follow-up-2')
      and m.state='sending' and m.due<now()-interval '15 minutes'`;
  await db`update hag.mail m set state='canceled',completed=now()
    where m.kind in ('invite-follow-up-1','invite-follow-up-2') and m.state='scheduled'
    and not exists (
      select 1 from hag.outreach o join hag.prospects p on p.id=o.prospect
      join hag.invites i on i.code_hash=o.code_hash and i.email=p.email
      where o.id=m.recipient_id and o.sent_at is not null
        and o.signup_at is null and o.signup_uid is null
        and p.permission is not null and p.consent_at is not null and p.unsubscribed_at is null
        and i.used_at is null and i.redeemed is null and not i.canceled and i.expires>now()
        and not exists(select 1 from hag.members where email=p.email)
    )`;
  // If a run was missed, never send both reminders together.
  await db`update hag.mail m set state='skipped',completed=now()
    from hag.mail second where m.kind='invite-follow-up-1' and m.state='scheduled'
    and second.id='invite-follow-up-2-'||m.recipient_id and second.due<=now()
    and second.state not in ('off','draft','canceled')`;
}

export async function claimFollowUp() {
  const db = sqlDB();
  const [job] =
    await db`update hag.mail m set state='sending',attempts=attempts+1,due=clock_timestamp()
    where m.id=(select id from hag.mail where state='scheduled' and due<=now()
      and kind in ('invite-follow-up-1','invite-follow-up-2')
      order by due,id limit 1 for update skip locked)
    returning id,recipient_id,kind`;
  return job;
}

export async function recordFollowUp(
  id: string,
  state: "sent" | "failed" | "uncertain" | "canceled",
) {
  const db = sqlDB();
  await db`update hag.mail set state=${state},completed=now() where id=${id} and state='sending'`;
}
