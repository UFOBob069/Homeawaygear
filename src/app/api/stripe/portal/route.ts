import { getStripe, billingUrl, checkedPrice } from "@/lib/stripe";
import { route, providerFor, RequestError } from "@/lib/api";
import { isPlan, isCadence } from "@/lib/plans";
export const POST = route(async (req) => {
  const { provider } = await providerFor(req);
  if (!provider.stripeCustomerId)
    throw new RequestError("Choose a plan first.");
  const stripe = getStripe(),
    { plan, cadence = "month" } = await req.json();
  if (!isCadence(cadence))
    throw new RequestError("Choose monthly or annual billing.");
  const subscription = provider.stripeSubscriptionId;
  const portal = await stripe.billingPortal.sessions.create({
    customer: provider.stripeCustomerId,
    return_url: billingUrl(),
    ...(process.env.STRIPE_PORTAL_CONFIG
      ? { configuration: process.env.STRIPE_PORTAL_CONFIG }
      : {}),
    ...(isPlan(plan) && subscription
      ? {
          flow_data: {
            type: "subscription_update_confirm" as const,
            subscription_update_confirm: {
              subscription,
              items: [
                {
                  id: (await stripe.subscriptions.retrieve(subscription)).items
                    .data[0].id,
                  price: await checkedPrice(plan, cadence),
                  quantity: 1,
                },
              ],
            },
          },
        }
      : {}),
  });
  return { url: portal.url };
});
