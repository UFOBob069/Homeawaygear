import Stripe from "stripe";
import { plans, planIds, type Plan } from "../src/lib/plans";
import assert from "node:assert/strict";

// Use an operator credential only for provisioning. The web app needs no product write access.
const site = "https://www.homeawaygear.com";
export const webhookEvents: Stripe.WebhookEndpointCreateParams.EnabledEvent[] =
  [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "customer.subscription.paused",
    "customer.subscription.resumed",
    "invoice.paid",
    "invoice.payment_failed",
    "charge.refunded",
    "charge.dispute.created",
    "radar.early_fraud_warning.created",
  ];

async function prepareCatalog(stripe: Stripe, live: boolean, taxCode: string) {
  const products: { product: string; prices: string[] }[] = [];
  const prices = {} as Record<Plan, string>;
  for (const id of planIds) {
    const plan = plans[id];
    const lookup = "homeawaygear_" + id + "_monthly_v1";
    const existing = await stripe.prices.list({
      lookup_keys: [lookup],
      expand: ["data.product"],
    });
    let price = existing.data[0];
    if (!price) {
      const product = await stripe.products.create(
        {
          name: "HomeAwayGear " + plan.title,
          description:
            (id === "unlimited"
              ? "Unlimited gear types"
              : "Up to " + plan.limit + " gear types") +
            " · Monthly directory listing",
          tax_code: taxCode,
          metadata: { service: "homeawaygear", plan: id },
        },
        { idempotencyKey: lookup + "_product" },
      );
      assert.equal(product.livemode, live);
      price = await stripe.prices.create(
        {
          product: product.id,
          currency: "usd",
          unit_amount: plan.price * 100,
          recurring: { interval: "month" },
          tax_behavior: "exclusive",
          lookup_key: lookup,
          expand: ["product"],
        },
        { idempotencyKey: lookup + "_price" },
      );
    }
    const product = price.product;
    assert(
      typeof product === "object" &&
        !product.deleted &&
        product.active &&
        product.metadata.service === "homeawaygear" &&
        product.metadata.plan === id &&
        product.tax_code === taxCode,
    );
    assert(
      price.active &&
        price.livemode === live &&
        price.tax_behavior === "exclusive" &&
        price.currency === "usd" &&
        price.unit_amount === plan.price * 100 &&
        price.recurring?.interval === "month" &&
        price.recurring.interval_count === 1,
    );
    prices[id] = price.id;
    products.push({ product: product.id, prices: [price.id] });
  }
  const metadata = { service: "homeawaygear", version: "1" };
  const settings = {
    business_profile: { headline: "Manage your HomeAwayGear listing" },
    default_return_url: site + "/dashboard/billing",
    metadata,
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" as const },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ["price" as const],
        proration_behavior: "create_prorations" as const,
        products,
      },
    },
  };
  let configId: string | undefined;
  for await (const config of stripe.billingPortal.configurations.list({
    active: true,
    limit: 100,
  })) {
    if (
      config.metadata?.service === metadata.service &&
      config.metadata?.version === metadata.version
    ) {
      assert.equal(config.livemode, live);
      configId = config.id;
      break;
    }
  }
  const portal = configId
    ? await stripe.billingPortal.configurations.update(configId, settings)
    : await stripe.billingPortal.configurations.create(settings, {
        idempotencyKey: "homeawaygear_portal_v1",
      });
  assert.equal(portal.livemode, live);
  assert(
    portal.features.subscription_update.enabled &&
      portal.features.subscription_cancel.enabled,
  );
  return { prices, portal: portal.id };
}

export function prepareSandbox(key: string, taxCode: string) {
  if (!/^[sr]k_test_/.test(key))
    throw Error("Provide a sandbox operator credential.");
  return prepareCatalog(new Stripe(key), false, taxCode);
}

// The operator must confirm the intended account, tax classification and registration
// coverage. This never creates a registration or changes the business address.
export async function prepareLiveBilling(
  key: string,
  accountId: string,
  taxCode: string,
) {
  if (!/^[sr]k_live_/.test(key))
    throw Error("A live operator credential is required.");
  const stripe = new Stripe(key);
  const account = await stripe.accounts.retrieveCurrent();
  assert(
    account.id === accountId &&
      account.charges_enabled &&
      account.payouts_enabled,
  );
  const [settings, registrations] = await Promise.all([
    stripe.tax.settings.retrieve(),
    stripe.tax.registrations.list({ status: "active", limit: 1 }),
  ]);
  if (
    !settings.livemode ||
    settings.status !== "active" ||
    !registrations.data.length
  )
    throw Error(
      "Review Stripe Tax settings and active registrations before launching automatic tax.",
    );
  await stripe.taxCodes.retrieve(taxCode);
  const url = site + "/api/stripe/webhook";
  for await (const endpoint of stripe.webhookEndpoints.list({ limit: 100 })) {
    if (endpoint.url === url)
      throw Error(
        "A webhook already exists. Check its settings and signing secret before continuing.",
      );
  }
  const catalog = await prepareCatalog(stripe, true, taxCode);
  const hook = await stripe.webhookEndpoints.create(
    {
      url,
      enabled_events: webhookEvents,
      api_version: "2026-11-18.endive",
      description: "HomeAwayGear host billing",
    },
    { idempotencyKey: "homeawaygear_webhook_v1" },
  );
  assert(hook.livemode && hook.secret);
  return { ...catalog, webhookSecret: hook.secret };
}
