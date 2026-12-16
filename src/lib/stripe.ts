import Stripe from "stripe";
import { randomInt } from "node:crypto";
import { planIds, amount, type Cadence, type Plan, active } from "./plans";
import { RequestError } from "./api";

let client: Stripe | undefined;
export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !process.env.STRIPE_WEBHOOK_SECRET)
    throw new RequestError(
      "Billing isn’t configured yet. No payment was taken.",
      503,
    );
  return (client ??= new Stripe(key));
}
export const priceId = (plan: Plan, cadence: Cadence = "month") =>
  process.env[
    "STRIPE_PRICE_" + plan.toUpperCase() + (cadence === "year" ? "_ANNUAL" : "")
  ];
export const planOf = (id: string) =>
  planIds.find(
    (plan) => !!id && (priceId(plan) === id || priceId(plan, "year") === id),
  );
export function billingUrl() {
  const base = new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://www.homeawaygear.com",
  );
  if (
    base.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(base.hostname)
  )
    throw new RequestError("Billing URL must use HTTPS.", 503);
  return base.origin + "/dashboard/billing";
}
export function validPrice(
  plan: Plan,
  price: Stripe.Price,
  cadence: Cadence = "month",
) {
  return (
    !!price.id &&
    price.id === priceId(plan, cadence) &&
    price.currency === "usd" &&
    price.unit_amount === amount(plan, cadence) * 100 &&
    price.recurring?.interval === cadence &&
    price.recurring.interval_count === 1
  );
}
export async function checkedPrice(plan: Plan, cadence: Cadence = "month") {
  const id = priceId(plan, cadence);
  if (!id) throw new RequestError("This plan isn’t configured yet.", 503);
  const price = await getStripe().prices.retrieve(id);
  if (!price.active || !validPrice(plan, price, cadence))
    throw new RequestError("The billing price does not match this plan.", 503);
  if (price.livemode && price.tax_behavior !== "exclusive")
    throw new RequestError("Check the tax settings for this price.", 503);
  return id;
}
export function integrationId() {
  return (
    "homeawaygear_" +
    Array.from({ length: 8 }, () =>
      String.fromCharCode(97 + randomInt(26)),
    ).join("")
  );
}
export const resourceId = (obj: string | { id: string } | null | undefined) =>
  typeof obj === "string" ? obj : obj?.id;
export function entitlement(sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  const plan = item && planOf(item.price.id);
  const cadence = item?.price.recurring?.interval === "year" ? "year" : "month";
  const valid =
    !!plan &&
    sub.items.data.length === 1 &&
    validPrice(plan, item.price, cadence);
  const invoice = sub.latest_invoice;
  const paid = typeof invoice === "object" && invoice?.status === "paid";
  // Only the current paid invoice or a real trial grants access. Delayed methods can be active while unpaid.
  return {
    plan: valid ? plan : null,
    published:
      valid &&
      active(sub.status) &&
      (sub.status === "trialing"
        ? !!(
            sub.metadata?.promo_hash &&
            sub.default_payment_method &&
            sub.trial_end &&
            sub.trial_end > Date.now() / 1000
          )
        : paid) &&
      !sub.pause_collection,
  };
}
