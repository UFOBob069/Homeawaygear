import { getStripe, billingUrl, checkedPrice } from "@/lib/stripe";
import { route, providerFor, RequestError } from "@/lib/api";
import { isPlan } from "@/lib/plans";
export const POST = route(async (req) => {
  const { provider } = await providerFor(req);
  if (!provider.stripeCustomerId)
    throw new RequestError("Choose a plan first.");
  const stripe = getStripe(),
    { plan } = await req.json();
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
                  price: await checkedPrice(plan),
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
