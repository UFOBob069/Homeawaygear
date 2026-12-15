import test from "node:test";
import assert from "node:assert/strict";
import { defaultFilters, filterRentals } from "../src/lib/directory";
import { samples } from "../src/lib/samples";
import { active, limitFor } from "../src/lib/plans";
import { entitlement } from "../src/lib/stripe";
import type Stripe from "stripe";
const search = (options: Partial<typeof defaultFilters>) =>
  filterRentals(samples, { ...defaultFilters, ...options }, []);
test("destination, ZIP code, plural search terms and delivery", () => {
  assert.equal(
    search({ where: "San Diego, CA", what: "chairs", method: "delivery" })
      .length,
    1,
  );
  assert.equal(search({ where: "32801", category: "Baby & kids" }).length, 2);
  assert.equal(search({ where: "Honolulu", method: "delivery" }).length, 0);
  assert.equal(search({ where: "Nonexistent" }).length, 0);
});
test("filter, sort and save are composable", () => {
  assert.deepEqual(
    search({ sort: "low", max: "14" }).map((i) => i.price),
    [8, 12, 14],
  );
  assert.deepEqual(
    filterRentals(samples, { ...defaultFilters, saved: true }, [
      "sample-boards",
    ]).map((i) => i.name),
    ["Longboard surfboard"],
  );
});
test("blocked dates are inclusive, including a one-day trip", () => {
  const items = [
    { ...samples[0], blockedFrom: "2027-01-12", blockedTo: "2027-01-14" },
  ];
  const available = (from: string, to = "") =>
    filterRentals(items, { ...defaultFilters, from, to }, []).length;
  assert.equal(available("2027-01-11", "2027-01-12"), 0);
  assert.equal(available("2027-01-14"), 0);
  assert.equal(available("2027-01-15"), 1);
});
test("listing type limits and allowed statuses", () => {
  assert.deepEqual(
    [limitFor(), limitFor("starter"), limitFor("plus"), limitFor("unlimited")],
    [5, 5, 15, Infinity],
  );
  assert.equal(active("past_due"), false);
  assert.equal(active("active"), true);
});
test("only paid, correctly priced subscriptions publish", () => {
  process.env.STRIPE_PRICE_STARTER = "price_starter";
  const sub = (
    price = 500,
    invoice = "paid",
    status = "active",
    id = "price_starter",
  ) =>
    ({
      status,
      latest_invoice: { status: invoice },
      items: {
        data: [
          {
            price: {
              id,
              currency: "usd",
              unit_amount: price,
              recurring: { interval: "month", interval_count: 1 },
            },
          },
        ],
      },
    }) as Stripe.Subscription;
  assert.deepEqual(entitlement(sub()), { published: true, plan: "starter" });
  for (const x of [
    sub(100),
    sub(500, "open"),
    sub(500, "open", "past_due"),
    sub(500, "paid", "canceled"),
    sub(500, "paid", "active", "unknown"),
    {
      ...sub(),
      pause_collection: { behavior: "void" as const, resumes_at: null },
    },
    { ...sub(), latest_invoice: null },
  ])
    assert.equal(entitlement(x).published, false);
});

test("Stripe signatures are checked before any database changes", async () => {
  process.env.STRIPE_SECRET_KEY = "sk_test_local_fixture";
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_local_fixture";
  const { POST } = await import("../src/app/api/stripe/webhook/route");
  const { getStripe } = await import("../src/lib/stripe");
  const payload = JSON.stringify({
    type: "customer.created",
    data: { object: {} },
  });
  const signature = getStripe().webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET,
  });
  const webhook = (body: string, header: string) =>
    POST(
      new Request("http://localhost/api/stripe/webhook", {
        method: "POST",
        headers: { "stripe-signature": header },
        body,
      }),
    );
  assert.equal((await webhook(payload, "")).status, 400);
  assert.equal((await webhook(payload + " ", signature)).status, 400);
  assert.equal((await webhook(payload, signature)).status, 200);
});
