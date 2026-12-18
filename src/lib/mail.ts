import { amount, isPlan, isCadence } from "./plans";
import { sqlDB } from "./pg";
const site = "https://www.homeawaygear.com";
export async function sendMail(
  id: string,
  to: string,
  subject: string,
  text: string,
  reply?: string,
) {
  const token = process.env.RESEND_API_KEY,
    from = process.env.INQUIRY_FROM;
  if (!token || !from) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        "Idempotency-Key": id,
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: reply,
        subject,
        text:
          text + "\n\nHomeAwayGear · Eagan Digital LLC\n" + site + "/support",
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
export async function enqueue(kind: string, uid: string, ref = uid) {
  const db = sqlDB();
  await db`insert into hag.mail(id,kind,recipient_id) values(${kind + "-" + ref},${kind},${uid}) on conflict do nothing`;
}
export async function schedule() {
  const db = sqlDB();
  await db`insert into hag.mail(id,kind,recipient_id)
 select 'reminder-'||d.id,'reminder',d.id from hag.directory d where d.verified and d.updates and d.created_at<now()-interval '24 hours' and not d.paused and not exists(select 1 from hag.items i where i.host_id=d.id)
 union all select 'trial-reminder-'||d.subscription,'trial-reminder',d.id from hag.directory d
 where d.status='trialing' and d.subscription is not null and (d.profile->'billing'->>'cancelAtEnd')='false'
 and to_timestamp((d.profile->'billing'->>'trialUntil')::double precision) between now() and now()+interval '8 days'
 union all select 'expiry-'||d.id,'expiry',d.id from hag.directory d where d.trial_end>now() and d.trial_end<=now()+interval '8 days' and d.subscription is null
 union all select 'monthly-'||to_char(current_date,'YYYY-MM')||'-'||d.id,'monthly',d.id from hag.directory d where d.updates and d.published and extract(day from current_date)=1 and d.created_at<date_trunc('month',current_date)
 union all select 'published-'||d.id,'published',d.id from hag.directory d where d.published
 on conflict do nothing`;
}
async function deliver(job: {
  id: string;
  kind: string;
  recipient_id: string;
}) {
  const db = sqlDB(),
    uid = job.recipient_id;
  const [host] = await db`select * from hag.directory where id=${uid}`;
  if (!host) return "skipped";
  const billing = host.profile.billing;
  const terms =
    host.status === "trialing" &&
    isPlan(host.plan) &&
    isCadence(billing?.cadence) &&
    !billing.cancelAtEnd &&
    billing.trialUntil > Date.now() / 1000
      ? "Your trial ends on " +
        new Date(billing.trialUntil * 1000).toUTCString() +
        ". Your card will be charged $" +
        amount(host.plan, billing.cadence) +
        " per " +
        billing.cadence +
        " plus applicable tax until canceled. To avoid a charge, cancel before then using Manage billing in Stripe at " +
        site +
        "/dashboard/billing"
      : "";
  // The account email was verified for the promo even if the inquiry inbox changes.
  if (job.kind === "trial-reminder") {
    if (!terms || job.id !== "trial-reminder-" + host.subscription)
      return "skipped";
    const [member] = await db`select email from hag.members where id=${uid}`;
    return member
      ? sendMail(
          job.id,
          member.email,
          "Your HomeAwayGear trial is ending",
          terms,
        )
      : "skipped";
  }
  if (!host.verified || host.paused) return "skipped";
  const send = (subject: string, body: string, reply?: string) =>
    sendMail(job.id, host.profile.contactEmail, subject, body, reply);
  const live = site + "/p/" + host.slug,
    settings =
      "\n\nChange account email preferences in Billing at " +
      site +
      "/dashboard/billing";
  switch (job.kind) {
    case "welcome":
      return send(
        "Your HomeAwayGear account is ready",
        "Your inquiry email is confirmed. You can save gear privately and review your listings before choosing to publish.\n" +
          site +
          "/dashboard/items",
      );
    case "published":
      return host.published
        ? send(
            "Your storefront is live",
            "Travelers can now contact you about your gear. Share your storefront at " +
              live +
              "\nCheck your inquiry inbox at " +
              site +
              "/dashboard/leads" +
              (terms ? "\n\n" + terms : ""),
          )
        : "skipped";
    case "expiry":
      return host.trial_end && !host.subscription
        ? send(
            "Your free listing period is ending",
            "Your free period ends on " +
              new Date(host.trial_end).toISOString().slice(0, 10) +
              " (UTC). Your saved gear will become private. No payment will be taken automatically. Review your options at " +
              site +
              "/dashboard/billing",
          )
        : "skipped";
    case "reminder":
      return host.updates &&
        !(await db`select 1 from hag.items where host_id=${uid} limit 1`).length
        ? send(
            "Your storefront is saved",
            "You have no gear listings yet. Resume your saved setup here.\n" +
              site +
              "/dashboard/items" +
              settings,
          )
        : "skipped";
    case "monthly": {
      if (!host.updates || !host.published) return "skipped";
      const [total] =
        await db`select (select coalesce(sum(total),0) from hag.activity where kind='listing_view' and scope=${uid} and day>=date_trunc('month',current_date)-interval '1 month' and day<date_trunc('month',current_date)) as views,(select count(*) from hag.inquiries where host_id=${uid} and created_at>=date_trunc('month',current_date)-interval '1 month' and created_at<date_trunc('month',current_date)) as leads`;
      return send(
        "Last month on HomeAwayGear",
        "Your listings received " +
          total.views +
          " recorded views and " +
          total.leads +
          " inquiries last month. Views are counted with visitor consent and may include repeat visits.\n" +
          site +
          "/dashboard" +
          settings,
      );
    }
    case "inquiry": {
      const [r] =
        await db`select details from hag.inquiries where id=${job.id.slice(8)} and host_id=${uid}`;
      if (!r) return "skipped";
      const i = r.details;
      return send(
        "New gear inquiry · HomeAwayGear",
        [
          "From " + i.customerName,
          i.destination,
          i.dates,
          i.message,
          "Reply to reach the traveler. This will reveal your email address to them. View your inbox at " +
            site +
            "/dashboard/leads",
        ]
          .filter(Boolean)
          .join("\n\n"),
        i.customerEmail,
      );
    }
    default:
      return "skipped";
  }
}
export async function flush(uid?: string) {
  const db = sqlDB();
  const jobs =
    await db`update hag.mail m set state='sending', attempts=attempts+1,due=now()+interval '15 minutes' where m.id in (select id from hag.mail where kind not in ('invite-follow-up-1','invite-follow-up-2') and state in ('scheduled','sending') and due<=now() ${uid ? db`and recipient_id=${uid}` : db``} order by due limit 30 for update skip locked) returning *`;
  for (let i = 0; i < jobs.length; i += 3)
    await Promise.all(
      jobs.slice(i, i + 3).map(async (j) => {
        const result = await deliver({
          id: j.id,
          kind: j.kind,
          recipient_id: j.recipient_id,
        });
        const state =
          result === "skipped"
            ? "skipped"
            : result
              ? "sent"
              : j.attempts >= 3
                ? "failed"
                : "scheduled";
        await db`update hag.mail set state=${state}, completed=case when ${state}='sent' then now() else null end, due=now()+interval '1 hour' where id=${j.id}`;
      }),
    );
  return jobs.length;
}
export async function queueNow(kind: string, uid: string, ref?: string) {
  await enqueue(kind, uid, ref);
  await flush(uid).catch(() => console.warn("Supplier notification deferred"));
}
