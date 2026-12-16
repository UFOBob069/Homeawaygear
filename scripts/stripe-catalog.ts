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

type LiveOptions = {
  products?: Record<Plan, string>;
  registrationPolicy?: "registered" | "none-confirmed";
};

export function confirmRegistrationPolicy(
  hasActiveRegistration: boolean,
  policy: LiveOptions["registrationPolicy"] = "registered",
) {
  if (hasActiveRegistration !== (policy === "registered"))
    throw Error(
      "Stripe registrations differ from the reviewed launch settings.",
    );
}

async function prepareCatalog(
  stripe: Stripe,
  live: boolean,
  taxCode: string,
  existingProducts?: Record<Plan, string>,
) {
  const products: { product: string; prices: string[] }[] = [];
  const prices = {} as Record<Plan, string>,
    annualPrices = {} as Record<Plan, string>;
  for (const id of planIds) {
    const plan = plans[id];
    const lookup = "homeawaygear_" + id + "_monthly_v1";
    const productId = existingProducts?.[id];
    if (existingProducts && !productId)
      throw Error("Missing approved product ID.");
    const existing = await stripe.prices.list({
      ...(productId
        ? { product: productId, active: true }
        : { lookup_keys: [lookup] }),
      expand: ["data.product"],
    });
    let price = existing.data.find((p) => p.recurring?.interval === "month");
    if (
      productId &&
      (!price ||
        existing.data.filter((p) => p.recurring?.interval === "month")
          .length !== 1 ||
        existing.has_more)
    )
      throw Error(
        "Expected one active monthly price for the approved product.",
      );
    if (!price) {
      const product = await stripe.products.create(
        {
          name: "HomeAwayGear " + plan.title,
          description:
            (id === "unlimited"
              ? "Unlimited gear types"
              : "Up to " + plan.limit + " gear types") + " · Directory listing",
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
        product.livemode === live &&
        product.name === "HomeAwayGear " + plan.title &&
        (productId
          ? product.id === productId
          : product.metadata.service === "homeawaygear" &&
            product.metadata.plan === id) &&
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
    const active = await stripe.prices.list({
      product: product.id,
      active: true,
      limit: 100,
    });
    const others = active.data.filter((p) => p.id !== price.id);
    assert(!active.has_more && others.length <= 1);
    const annualKey = "homeawaygear_" + id + "_annual_v1";
    const annual =
      others[0] ??
      (await stripe.prices.create(
        {
          product: product.id,
          currency: "usd",
          unit_amount: plan.annual * 100,
          recurring: { interval: "year" },
          tax_behavior: "exclusive",
          lookup_key: annualKey,
        },
        { idempotencyKey: annualKey },
      ));
    assert(
      annual.livemode === live &&
        annual.active &&
        annual.currency === "usd" &&
        annual.tax_behavior === "exclusive" &&
        annual.recurring?.interval === "year" &&
        annual.recurring.interval_count === 1 &&
        annual.unit_amount === plan.annual * 100,
    );
    annualPrices[id] = annual.id;
    products.push({ product: product.id, prices: [price.id, annual.id] });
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
        trial_update_behavior: "continue_trial" as const,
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
      portal.features.subscription_cancel.enabled &&
      portal.features.subscription_update.trial_update_behavior ===
        "continue_trial",
  );
  return { prices, annualPrices, portal: portal.id };
}

export function prepareSandbox(key: string, taxCode: string) {
  if (!/^(?:[sr]k|rkcs)_test_/.test(key))
    throw Error("Provide a sandbox operator credential.");
  return prepareCatalog(new Stripe(key), false, taxCode);
}

// The operator must confirm the intended account, tax classification and registration
// coverage. This never creates a registration or changes the business address.
export async function prepareLiveBilling(
  key: string,
  accountId: string,
  taxCode: string,
  options: LiveOptions = {},
) {
  if (!/^[sr]k_live_/.test(key))
    throw Error("A live operator credential is required.");
  assert(/^acct_[a-zA-Z0-9]+$/.test(accountId));
  let stripe = new Stripe(key);
  try {
    const account = await stripe.accounts.retrieveCurrent();
    assert(
      account.id === accountId &&
        account.charges_enabled &&
        account.payouts_enabled,
    );
  } catch (error) {
    // A restricted billing key may lack Accounts read access. For a Dashboard
    // launch the operator verifies active Payments and Payouts in Account status
    // and supplies the complete catalog from that account. Scope all requests
    // to that account and verify all three IDs before any writes.
    if (
      !(error instanceof Stripe.errors.StripePermissionError) ||
      !key.startsWith("rk_live_") ||
      !options.products ||
      !planIds.every((id) => /^prod_[a-zA-Z0-9]+$/.test(options.products![id]))
    )
      throw error;
    stripe = new Stripe(key, { stripeAccount: accountId });
  }
  const [settings, registrations] = await Promise.all([
    stripe.tax.settings.retrieve(),
    stripe.tax.registrations.list({ status: "active", limit: 1 }),
  ]);
  if (!settings.livemode || settings.status !== "active")
    throw Error(
      "Confirm the live Stripe Tax head office before launching automatic tax.",
    );
  confirmRegistrationPolicy(
    registrations.data.length > 0,
    options.registrationPolicy,
  );
  if (!options.products) await stripe.taxCodes.retrieve(taxCode);
  const url = site + "/api/stripe/webhook";
  for await (const endpoint of stripe.webhookEndpoints.list({ limit: 100 })) {
    if (endpoint.url === url)
      throw Error(
        "A webhook already exists. Check its settings and signing secret before continuing.",
      );
  }
  const catalog = await prepareCatalog(stripe, true, taxCode, options.products);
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
