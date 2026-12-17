import type Stripe from "stripe";
import { sqlDB } from "./pg";
import { entitlement } from "./stripe";
import { RequestError } from "./api";
export async function lockCheckout(
  uid: string,
  attempt: string,
  limit: number,
  hadOffer = false,
) {
  return sqlDB().begin(async (db) => {
    await db`select id from hag.hosts where id=${uid} for update`;
    const [member] =
      await db`select trial_end from hag.members where id=${uid}`;
    if (member?.trial_end && !hadOffer)
      throw new RequestError(
        "Your offer was activated. Refresh Billing to continue.",
        409,
      );
    const [row] =
      await db`select count(*)::int as n from hag.items where host_id=${uid}`;
    if (!row.n)
      throw new RequestError("Add your first gear listing before paying.", 409);
    if (row.n > limit)
      throw new RequestError("Choose a plan that fits your inventory.", 409);
    const [r] =
      await db`insert into hag.checkout(host_id,attempt,expires) values(${uid},${attempt},${Date.now() + 120000}) on conflict(host_id) do update set attempt=excluded.attempt,expires=excluded.expires where checkout.expires<=${Date.now()} returning session_id`;
    if (!r)
      throw new RequestError(
        "Checkout is already opening. Try again shortly.",
        409,
      );
    return r.session_id as string | undefined;
  });
}
export async function handleSubscription(
  sub: Stripe.Subscription,
  customer: string,
  event: Stripe.Event,
  review: boolean,
) {
  const db = sqlDB();
  await db.begin(async (tx) => {
    const [host] =
      await tx`select id,subscription from hag.hosts where customer=${customer} for update`;
    if (!host) return;
    if (review) {
      await tx`insert into hag.reviews(event_id,host_id,subscription_id,kind) values(${event.id},${host.id},${sub.id},${event.type}) on conflict do nothing`;
      return;
    }
    if (host.subscription && host.subscription !== sub.id) {
      const [old] =
        await tx`select created from hag.subscriptions where id=${host.subscription}`;
      if (
        Number(old?.created || 0) >= sub.created ||
        ["incomplete_expired", "canceled"].includes(sub.status)
      )
        return;
    }
    const { plan, published: eligible } = entitlement(sub);
    const saved =
      await tx`insert into hag.subscriptions(id,host_id,customer,status,plan,event_time,created,period_end) values
 (${sub.id},${host.id},${customer},${sub.status},${plan},${event.created},${sub.created},${sub.items.data[0].current_period_end})
 on conflict(id) do update set status=excluded.status,plan=excluded.plan,event_time=excluded.event_time,period_end=excluded.period_end
 where subscriptions.host_id=excluded.host_id and subscriptions.event_time<=excluded.event_time returning id`;
    if (saved.length) {
      const billing = {
        cadence:
          sub.items.data[0].price.recurring?.interval === "year"
            ? "year"
            : "month",
        trialUntil: sub.status === "trialing" ? sub.trial_end : null,
        periodEnd: sub.items.data[0].current_period_end,
        cancelAtEnd: !!(sub.cancel_at_period_end || sub.cancel_at),
      };
      const claimed =
        eligible && sub.metadata?.promo_hash
          ? await tx`update hag.invites set plan=case when used_at is null then ${plan} else plan end,used_at=coalesce(used_at,now()) where code_hash=${sub.metadata.promo_hash} and redeemed=${host.id} and not canceled returning code_hash`
          : [];
      const published =
        eligible && (sub.status !== "trialing" || claimed.length === 1);
      await tx`update hag.hosts set profile=profile || jsonb_build_object('billing',${db.json(billing)}::jsonb), subscription=${sub.id},status=${sub.status},plan=${plan},published=${published},updated_at=now() where id=${host.id}`;
      if (published)
        await tx`insert into hag.mail(id,kind,recipient_id)values(${"published-" + host.id},'published',${host.id}) on conflict do nothing`;
    }
  });
}
