import assert from "node:assert/strict";
import test from "node:test";
import type Stripe from "stripe";
import { handleSubscription, lockCheckout } from "../src/lib/pg-billing";
import { key, sqlDB, putItem, findHost, zipArray } from "../src/lib/pg";
import { loadCatalog } from "../src/lib/catalog";

// To run, apply the migration to a disposable loopback PostgreSQL database.
// This never accepts a remote connection or calls the Stripe API.
const url = process.env.HAG_DATABASE_URL;
const local =
  !!url &&
  ["localhost", "127.0.0.1"].includes(new URL(url).hostname) &&
  process.env.HAG_TEST_DB === "true";
test(
  "Postgres locks checkout, enforces listing ownership, and follows signed billing state",
  { skip: !local },
  async () => {
    const db = sqlDB(),
      uid = key(),
      customer = "cus_" + uid,
      slug = "fixture-" + uid,
      subId = "sub_" + uid;
    const host = {
      businessName: "Rental test",
      contactEmail: "private@example.com",
      description: "A test store",
      serviceArea: {
        city: "Orlando",
        state: "FL",
        zipCodes: ["32801"],
        radiusMiles: 10,
      },
    };
    process.env.STRIPE_PRICE_STARTER = "price_starter";
    process.env.STRIPE_PRICE_PLUS = "price_plus";
    const subscription = (status: string, upgrade = false) =>
      ({
        id: subId,
        status,
        created: 1,
        latest_invoice: { status: "paid" },
        items: {
          data: [
            {
              current_period_end: 1999999999,
              price: {
                id: upgrade ? "price_plus" : "price_starter",
                currency: "usd",
                unit_amount: upgrade ? 1000 : 500,
                recurring: { interval: "month", interval_count: 1 },
              },
            },
          ],
        },
      }) as Stripe.Subscription;
    const event = (created: number) =>
      ({
        created,
        id: "evt_" + uid + created,
        type: "customer.subscription.updated",
      }) as Stripe.Event;
    try {
      const [codes] =
        await db`select ${zipArray(["03201-1234", " 32801 "])} as zips, ${zipArray([])} as empty`;
      assert.deepEqual(codes.zips, ["03201", "32801"]);
      assert.deepEqual(codes.empty, []);
      await db`insert into hag.hosts(id,slug,profile,city,region,zips,customer) values(${uid},${slug},${db.json(host)},'Orlando','FL',array['32801'],${customer})`;
      await assert.rejects(lockCheckout(uid, key(), 5), /Add your first/);
      await db`insert into hag.members(id,email,verified,version,agreed_at) values(${uid},${host.contactEmail},${host.contactEmail},'2026-12-15',now())`;
      const item = {
        name: "Mountain bike",
        category: "Bikes",
        specs: { Type: "Mountain bike" },
        quantity: 10,
      };
      const created = await Promise.all(
        Array.from({ length: 6 }, () => putItem(uid, { item })),
      );
      const attempts = await Promise.allSettled([
        lockCheckout(uid, key(), 5),
        lockCheckout(uid, key(), 5),
      ]);
      assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(created.filter((r) => "id" in r).length, 5);
      assert.ok(
        "error" in
          (await putItem(key(), {
            id: created.find((r) => "id" in r)?.id,
            remove: true,
          })),
      );
      assert.equal((await loadCatalog(slug)).rentals.length, 0);
      await handleSubscription(
        subscription("active"),
        customer,
        event(2),
        false,
      );
      const publicRows = (await loadCatalog(undefined, "32801")).rentals.filter(
        (x) => x.host.id === uid,
      );
      assert.equal(publicRows.length, 5);
      assert.ok(!JSON.stringify(publicRows).includes(host.contactEmail));
      await handleSubscription(
        subscription("active", true),
        customer,
        event(3),
        false,
      );
      assert.equal((await findHost(uid))?.plan, "plus");
      assert.ok("id" in (await putItem(uid, { item })));
      await handleSubscription(
        subscription("active"),
        customer,
        event(4),
        false,
      );
      assert.equal((await loadCatalog(slug)).rentals.length, 5);
      await handleSubscription(
        subscription("past_due"),
        customer,
        event(5),
        false,
      );
      assert.equal((await findHost(uid))?.published, false);
      await handleSubscription(
        subscription("canceled"),
        customer,
        event(6),
        false,
      );
      await handleSubscription(
        subscription("active"),
        customer,
        event(2),
        false,
      );
      assert.equal((await findHost(uid))?.subscriptionStatus, "canceled");
      assert.equal((await loadCatalog(slug)).rentals.length, 0);
    } finally {
      await db`delete from hag.hosts where id=${uid} and slug=${slug} and customer=${customer}`;
      await db`delete from hag.mail where recipient_id=${uid}`;
      await db`delete from hag.members where id=${uid}`;
      await db.end();
    }
  },
);
