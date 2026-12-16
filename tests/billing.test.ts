import assert from "node:assert/strict";
import test from "node:test";
import { checkoutReady } from "../src/lib/billing-config.mjs";
import { comparison } from "../src/lib/earnings";
import { planIds, plans } from "../src/lib/plans";
import { checkedPrice, getStripe } from "../src/lib/stripe";
import {
  confirmRegistrationPolicy,
  prepareLiveBilling,
  prepareSandbox,
} from "../scripts/stripe-catalog";

const sandbox = {
  STRIPE_SECRET_KEY: "rk_test_fixture",
  STRIPE_WEBHOOK_SECRET: "whsec_fixture",
  STRIPE_PRICE_STARTER: "price_starter",
  STRIPE_PRICE_PLUS: "price_plus",
  STRIPE_PRICE_UNLIMITED: "price_unlimited",
};

test("provisioning rejects credentials from the other Stripe mode before any writes", async () => {
  assert.throws(
    () => prepareSandbox("rk_live_fixture", "txcd_90050001"),
    /sandbox operator credential/,
  );
  await assert.rejects(
    prepareLiveBilling(
      sandbox.STRIPE_SECRET_KEY,
      "acct_fixture",
      "txcd_90050001",
    ),
    /live operator credential/,
  );
});

test("launching without registrations requires a matching explicit decision", () => {
  assert.throws(() => confirmRegistrationPolicy(false));
  assert.throws(() => confirmRegistrationPolicy(true, "none-confirmed"));
  assert.doesNotThrow(() => confirmRegistrationPolicy(true));
  assert.doesNotThrow(() => confirmRegistrationPolicy(false, "none-confirmed"));
});

test("test keys are usable locally but never enable production checkout", () => {
  assert.equal(checkoutReady(sandbox), true);
  assert.equal(
    checkoutReady({
      ...sandbox,
      VERCEL_ENV: "production",
      STRIPE_AUTOMATIC_TAX: "true",
    }),
    false,
  );
});

test("live checkout requires Stripe Tax, distinct prices and a webhook", () => {
  for (const key of ["rk_live_fixture", "sk_live_fixture"]) {
    const live = {
      ...sandbox,
      VERCEL_ENV: "production",
      STRIPE_SECRET_KEY: key,
      STRIPE_AUTOMATIC_TAX: "true",
    };
    assert.equal(checkoutReady(live), true);
    for (const override of [
      { STRIPE_AUTOMATIC_TAX: undefined },
      { STRIPE_AUTOMATIC_TAX: "false" },
      { STRIPE_SECRET_KEY: "pk_live_fixture" },
      { STRIPE_WEBHOOK_SECRET: undefined },
      { STRIPE_PRICE_PLUS: undefined },
      { STRIPE_PRICE_UNLIMITED: live.STRIPE_PRICE_PLUS },
    ]) {
      assert.equal(checkoutReady({ ...live, ...override }), false);
    }
  }
});

test("live monthly listing prices must be monthly, active and tax-exclusive", async (t) => {
  Object.assign(process.env, sandbox);
  const price = {
    id: sandbox.STRIPE_PRICE_STARTER,
    livemode: true,
    active: true,
    tax_behavior: "exclusive",
    currency: "usd",
    unit_amount: 500,
    recurring: { interval: "month", interval_count: 1 },
  };
  const retrieve = t.mock.method(
    getStripe().prices,
    "retrieve",
    async () => price,
  );
  assert.equal(await checkedPrice("starter"), price.id);
  for (const change of [
    { tax_behavior: "inclusive" },
    { tax_behavior: "unspecified" },
    { active: false },
    { unit_amount: 1000 },
    { recurring: { interval: "year", interval_count: 1 } },
  ]) {
    retrieve.mock.mockImplementation(async () => ({ ...price, ...change }));
    await assert.rejects(checkedPrice("starter"), { status: 503 });
  }
});

test("annual plans save two months, require separate price IDs and verify amount and interval", async (t) => {
  const annual = {
    ...sandbox,
    STRIPE_PRICE_STARTER_ANNUAL: "price_starter_year",
    STRIPE_PRICE_PLUS_ANNUAL: "price_plus_year",
    STRIPE_PRICE_UNLIMITED_ANNUAL: "price_unlimited_year",
  };
  assert.equal(checkoutReady(sandbox, true), false);
  assert.equal(checkoutReady(annual, true), true);
  assert.equal(
    checkoutReady(
      { ...annual, STRIPE_PRICE_UNLIMITED_ANNUAL: "price_starter" },
      true,
    ),
    false,
  );
  Object.assign(process.env, annual);
  const retrieve = t.mock.method(
    getStripe().prices,
    "retrieve",
    async (): Promise<unknown> => null,
  );
  for (const id of planIds) {
    const plan = plans[id];
    assert.equal(plan.annual, plan.price * 10);
    assert.equal(
      comparison(600, id, "year")[0].fee,
      Math.round((plan.annual * 100) / 12) / 100,
    );
    const price = {
      id: "price_" + id + "_year",
      currency: "usd",
      active: true,
      livemode: true,
      tax_behavior: "exclusive",
      unit_amount: plan.annual * 100,
      recurring: { interval: "year", interval_count: 1 },
    };
    retrieve.mock.mockImplementation(async () => price);
    assert.equal(await checkedPrice(id, "year"), price.id);
    for (const override of [
      { tax_behavior: "inclusive" },
      { unit_amount: plan.price * 100 },
      { recurring: { interval: "month", interval_count: 1 } },
      { recurring: { interval: "year", interval_count: 2 } },
    ]) {
      retrieve.mock.mockImplementation(async () => ({ ...price, ...override }));
      await assert.rejects(checkedPrice(id, "year"), { status: 503 });
    }
  }
});
