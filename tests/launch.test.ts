import test from "node:test";
import assert from "node:assert/strict";
import { parseInventory, template } from "../src/lib/import";
import { key, sqlDB, findHost } from "../src/lib/pg";
import { lockCheckout } from "../src/lib/pg-billing";
import type Stripe from "stripe";
import { getStripe } from "../src/lib/stripe";
import { POST as checkout } from "../src/app/api/stripe/create-checkout-session/route";
import { POST as webhook } from "../src/app/api/stripe/webhook/route";
import {
  admin,
  issueInvite,
  requestCode,
  confirmAddress,
  digest,
  validatePromo,
  checkPublication,
} from "../src/lib/launch";
import { getAdminAuth } from "../src/lib/firebase-admin";
import { trialPlan } from "../src/lib/plans";
import { version } from "../src/lib/policies";
import { loadCatalog } from "../src/lib/catalog";
import { enqueue, flush, schedule } from "../src/lib/mail";
import { POST as bulk } from "../src/app/api/import/route";
import { GET as preview } from "../src/app/api/preview/route";
import { GET as report, POST as manage } from "../src/app/api/owner/route";
import { POST as help } from "../src/app/api/support/route";
import { POST as activity } from "../src/app/api/activity/route";
import { POST as items } from "../src/app/api/items/route";
import { POST as inquiry } from "../src/app/api/inquiries/route";
import { POST as launch } from "../src/app/api/launch/route";
import { POST as profile } from "../src/app/api/profile/route";
import { GET as cron } from "../src/app/api/launch/cron/route";
test("CSV handles commas, quotes and invalid data without partial import", () => {
  assert.equal(parseInventory(template)[0].quantity, 4);
  assert.equal(
    parseInventory(template.replace("Folding chair", '"Folding, ""wide"""'))[0]
      .description,
    'Folding, "wide"',
  );
  assert.throws(() => parseInventory(template.replace(",4,", ",-1,")));
  assert.throws(() => parseInventory(template.replace(",Beach,", ",Other,")));
  assert.throws(() => parseInventory(template.repeat(105)));
});
test("owner and cron routes do not accept anonymous requests", async () => {
  const r = new Request("http://localhost/");
  await assert.rejects(admin(r), /Sign in/);
  assert.equal((await cron(r)).status, 401);
});
const url = process.env.HAG_DATABASE_URL;
const local =
  !!url &&
  ["127.0.0.1", "localhost"].includes(new URL(url).hostname) &&
  process.env.HAG_TEST_DB === "true" &&
  process.env.FIREBASE_ADMIN_PROJECT_ID?.startsWith("demo-");
test("trial plan selection keeps the supplier’s choice or suggests the lowest tier that fits", () => {
  assert.equal(trialPlan(1), "starter");
  assert.equal(trialPlan(5, "unlimited"), "unlimited");
  assert.equal(trialPlan(6, "starter"), "plus");
  assert.equal(trialPlan(15), "plus");
  assert.equal(trialPlan(16, "plus"), "unlimited");
});
test(
  "private promo codes, card checkout, webhooks, private drafts, imports, reports, moderation, expiration and delivery",
  { skip: !local },
  async (t) => {
    const db = sqlDB(),
      uid = key(),
      email = uid + "@example.com",
      login = key() + "@example.com";
    const events: {
      to: string[];
      text: string;
      subject: string;
      reply_to?: string;
    }[] = [];
    const identity = {
      uid,
      email,
      email_verified: false,
      auth_time: Date.now() / 1000,
    };
    t.mock.method(getAdminAuth(), "verifyIdToken", async () => identity);
    t.mock.method(
      globalThis,
      "fetch",
      async (address: string, options: RequestInit) => {
        assert.equal(address, "https://api.resend.com/emails");
        events.push(JSON.parse(String(options.body)));
        return new Response("{}", { status: 200 });
      },
    );
    process.env.INQUIRY_FROM = login;
    process.env.RESEND_API_KEY = "test-only";
    process.env.HAG_ADMINS = login;
    process.env.CRON_SECRET = "fixture";
    const request = (body?: unknown) =>
      new Request("http://localhost/api/fixture", {
        method: body ? "POST" : "GET",
        body: JSON.stringify(body),
        headers: {
          authorization: "Bearer fixture",
          "x-forwarded-for": uid,
          "content-type": "application/json",
        },
      });
    const host = {
      businessName: "Sample business",
      website: "sample.example.com/rentals",
      description: "Demo",
      contactEmail: email,
      contactPhone: "",
      handoff: "pickup",
      deliveryHours: "",
      pickupHours: "M-F",
      deliveryNotes: "",
      serviceArea: {
        city: "Orlando",
        state: "FL",
        zipCodes: ["32801"],
        radiusMiles: 0,
      },
      categories: [],
      logo: "",
      heroImage: "",
      pricingStyle: "daily",
    };
    let requestId = "",
      gearRequestId = "";
    try {
      assert.equal((await report(request())).status, 403);
      assert.equal(
        (await launch(request({ action: "consent", version, updates: true })))
          .status,
        200,
      );
      assert.equal((await profile(request(host))).status, 200);
      assert.throws(() =>
        checkPublication({} as Parameters<typeof checkPublication>[0]),
      );
      const imported = parseInventory(template);
      assert.equal((await bulk(request(imported))).status, 200);
      assert.equal((await bulk(request(imported))).status, 400);
      const draft = await (await preview(request())).json();
      assert.equal(draft.rentals.length, 1);
      assert.ok(!JSON.stringify(draft).includes(email));
      assert.equal(draft.host.website, "https://sample.example.com/rentals");
      const stock = { id: draft.rentals[0].id, soldOut: true };
      assert.equal((await items(request({ ...stock, id: key() }))).status, 409);
      assert.equal((await items(request(stock))).status, 200);
      const unavailable = await (await preview(request())).json();
      assert.equal(unavailable.rentals[0].soldOut, true);
      assert.equal(unavailable.rentals[0].quantity, 4);
      assert.equal(
        (await items(request({ ...stock, soldOut: false }))).status,
        200,
      );
      const { slug } = draft.host;
      assert.equal((await loadCatalog(slug)).rentals.length, 0);
      await requestCode(uid, email);
      const code = events[0].text.match(/\d{6}/)![0];
      await assert.rejects(
        confirmAddress(uid, email, code === "000000" ? "111111" : "000000"),
      );
      await confirmAddress(uid, email, code);
      await assert.rejects(confirmAddress(uid, email, code));
      checkPublication((await findHost(uid))!);
      const invalid = await issueInvite("owner", login, "plus");
      await assert.rejects(validatePromo(uid, invalid));
      const revoked = await issueInvite("owner", email);
      await db`update hag.invites set canceled=true where code_hash=${digest(revoked)}`;
      await assert.rejects(validatePromo(uid, revoked));
      const expired = await issueInvite("owner", email, "plus");
      await db`update hag.invites set expires=now()-interval '1 minute' where code_hash=${digest(expired)}`;
      await assert.rejects(validatePromo(uid, expired));
      const promo = await issueInvite("owner", email, "plus");
      assert.match(promo, /^HAG-[A-F0-9]{12}$/);
      await assert.rejects(issueInvite("owner", email, "plus"));
      assert.equal(
        (await launch(request({ action: "redeem", code: promo }))).status,
        400,
      );
      const result = await (
        await launch(request({ action: "promo", code: promo.toLowerCase() }))
      ).json();
      assert.deepEqual(result.plans, ["starter", "plus", "unlimited"]);
      assert.ok(!result.hash);
      assert.equal((await findHost(uid))!.published, false);
      await lockCheckout(uid, key(), 5);
      await assert.rejects(lockCheckout(uid, key(), 5), /already opening/);
      await db`update hag.checkout set expires=0 where host_id=${uid}`;
      Object.assign(process.env, {
        STRIPE_SECRET_KEY: "rk_test_fixture",
        STRIPE_WEBHOOK_SECRET: "whsec_fixture",
        STRIPE_PRICE_STARTER: "price_starter",
        STRIPE_PRICE_PLUS: "price_plus",
        STRIPE_PRICE_UNLIMITED: "price_unlimited",
        STRIPE_PRICE_STARTER_ANNUAL: "price_starter_year",
        STRIPE_PRICE_PLUS_ANNUAL: "price_plus_year",
        STRIPE_PRICE_UNLIMITED_ANNUAL: "price_unlimited_year",
        STRIPE_AUTOMATIC_TAX: "true",
      });
      const stripe = getStripe(),
        customer = "cus_" + uid;
      const price = (id: string) => ({
        id,
        active: true,
        currency: "usd",
        unit_amount:
          (id.includes("unlimited") ? 2000 : id.includes("plus") ? 1000 : 500) *
          (id.endsWith("_year") ? 10 : 1),
        recurring: {
          interval: id.endsWith("_year") ? "year" : "month",
          interval_count: 1,
        },
      });
      t.mock.method(stripe.prices, "retrieve", async (id: string) => price(id));
      t.mock.method(stripe.customers, "create", async () => ({ id: customer }));
      t.mock.method(stripe.subscriptions, "list", async () => ({ data: [] }));
      const sessions: Stripe.Checkout.SessionCreateParams[] = [];
      t.mock.method(
        stripe.checkout.sessions,
        "create",
        async (params: Stripe.Checkout.SessionCreateParams) => {
          sessions.push(params);
          return {
            id: "cs_" + sessions.length,
            url: "https://checkout.stripe.com/fixture",
          };
        },
      );
      t.mock.method(stripe.checkout.sessions, "retrieve", async () => ({
        customer,
        client_reference_id: uid,
        status: "open",
      }));
      const expire = t.mock.method(
        stripe.checkout.sessions,
        "expire",
        async () => ({ status: "expired" }),
      );
      const choice = {
        plan: "plus",
        cadence: "year",
        promo,
        trialConsent: version,
      };
      assert.equal(
        (await checkout(request({ ...choice, trialConsent: undefined })))
          .status,
        400,
      );
      assert.equal(
        (await checkout(request({ ...choice, plan: "invalid" }))).status,
        400,
      );
      assert.equal(
        (await checkout(request({ ...choice, promo: "invalid" }))).status,
        409,
      );
      assert.equal(sessions.length, 0);
      assert.equal((await checkout(request({ plan: "plus" }))).status, 200);
      assert.equal(sessions[0].subscription_data, undefined);
      assert.equal(sessions[0].line_items?.[0].price, "price_plus");
      // A code originally issued for Plus can move between all six prices
      // before checkout completes. Changing the choice expires the old session.
      for (const [plan, monthly] of [
        ["starter", 5],
        ["plus", 10],
        ["unlimited", 20],
      ] as const) {
        for (const cadence of ["month", "year"]) {
          const result = await checkout(request({ ...choice, plan, cadence }));
          assert.equal(
            result.status,
            200,
            plan + " " + cadence + " " + (await result.text()),
          );
          const created = sessions.at(-1)!;
          assert.equal(
            created.line_items?.[0].price,
            "price_" + plan + (cadence === "year" ? "_year" : ""),
          );
          assert.equal(created.subscription_data?.metadata?.plan, plan);
          assert.equal(created.subscription_data?.metadata?.cadence, cadence);
          assert.equal(
            created.subscription_data?.metadata?.promo_hash,
            digest(promo),
          );
          assert.equal(created.subscription_data?.trial_period_days, 90);
          assert.equal(created.payment_method_collection, "always");
          assert.ok(
            created.custom_text?.submit &&
              created.custom_text.submit.message.includes(
                "$" +
                  monthly * (cadence === "year" ? 10 : 1) +
                  " per " +
                  cadence,
              ),
          );
        }
      }
      assert.equal(expire.mock.callCount(), 6);
      const params = sessions.at(-1)!;
      assert.equal(params.line_items?.[0].price, "price_unlimited_year");
      assert.equal(params.automatic_tax?.enabled, true);
      assert.equal(params.payment_method_collection, "always");
      assert.deepEqual(params.allowed_payment_method_types, ["card"]);
      assert.equal(params.subscription_data?.trial_period_days, 90);
      assert.equal(
        params.subscription_data?.trial_settings?.end_behavior
          .missing_payment_method,
        "cancel",
      );
      assert.equal(
        params.subscription_data?.metadata?.promo_hash,
        digest(promo),
      );
      assert.equal((await findHost(uid))!.published, false);
      const now = Math.floor(Date.now() / 1000);
      const sub = {
        id: "sub_" + uid,
        status: "trialing",
        customer,
        created: now,
        metadata: params.subscription_data?.metadata,
        trial_end: now + 90 * 86400,
        default_payment_method: "",
        latest_invoice: { status: "paid" },
        items: {
          data: [
            {
              current_period_end: now + 90 * 86400,
              price: price("price_unlimited_year"),
            },
          ],
        },
      };
      t.mock.method(stripe.subscriptions, "retrieve", async () => sub);
      let sequence = 0;
      async function notify() {
        const payload = JSON.stringify({
          id: "evt_" + uid + ++sequence,
          type: "customer.subscription.updated",
          created: now + sequence,
          data: { object: { id: sub.id } },
        });
        const signature = stripe.webhooks.generateTestHeaderString({
          payload,
          secret: "whsec_fixture",
        });
        assert.equal(
          (
            await webhook(
              new Request("http://localhost/api/stripe/webhook", {
                method: "POST",
                body: payload,
                headers: { "stripe-signature": signature },
              }),
            )
          ).status,
          200,
        );
      }
      await notify();
      assert.equal((await findHost(uid))!.published, false);
      sub.default_payment_method = "pm_fixture";
      await notify();
      await notify();
      const trial = (await findHost(uid))!;
      assert.equal(trial.plan, "unlimited");
      assert.equal(
        (
          await db`select plan from hag.invites where code_hash=${digest(promo)}`
        )[0].plan,
        "unlimited",
      );
      assert.equal(trial.published, true);
      assert.equal(trial.paid, false);
      assert.equal(trial.billing?.cadence, "year");
      assert.equal(trial.stripeCustomerId, customer);
      assert.equal(trial.billing?.trialUntil, sub.trial_end);
      assert.ok(
        (
          await db`select used_at from hag.invites where code_hash=${digest(promo)}`
        )[0].used_at,
      );
      assert.equal((await checkout(request(choice))).status, 409);
      assert.equal(
        (await profile(request({ ...host, billing: { cadence: "month" } })))
          .status,
        200,
      );
      assert.equal((await findHost(uid))?.billing?.cadence, "year");
      assert.equal(
        events.filter((e) => e.subject.includes("storefront is live")).length,
        1,
      );
      const listing = (await loadCatalog(slug)).rentals[0];
      assert.equal(listing.name, "Beach chair");
      assert.equal(
        (await activity(request({ name: "listing_view", slug }))).status,
        200,
      );
      const reply = await inquiry(
        request({
          name: "Test",
          email: login,
          message: "Available?",
          destination: "Orlando",
          dates: "",
          providerId: uid,
          itemId: listing.id,
        }),
      );
      assert.equal(reply.status, 200);
      assert.ok(events.some((e) => e.reply_to === login && e.to[0] === email));
      const general = {
        name: "Test",
        email: login,
        message: "Can I get a bundle?",
        destination: "Orlando",
        dates: "",
        providerId: uid,
      };
      assert.equal(
        (await inquiry(request({ ...general, itemId: key() }))).status,
        404,
      );
      assert.equal((await inquiry(request(general))).status, 200);
      assert.ok(
        events.some(
          (e) => e.text.includes("Storefront inquiry") && e.to[0] === email,
        ),
      );
      const ticket = await help(
        request({
          kind: "report",
          email: login,
          listing: listing.id,
          website: "",
          message: "Please check",
          company_site: "",
        }),
      );
      requestId = (await ticket.json()).ref;
      const gearRequest = {
        kind: "gear",
        listing: "orlando-fl--baby-gear",
        website: "",
        email: login,
        message: "Stroller needed for our trip",
        company_site: "",
      };
      assert.equal(
        (await help(request({ ...gearRequest, listing: "/invalid-route" })))
          .status,
        400,
      );
      const gearTicket = await help(request(gearRequest));
      assert.equal(gearTicket.status, 200);
      gearRequestId = (await gearTicket.json()).ref;
      identity.email = login;
      assert.equal((await report(request())).status, 403);
      identity.email_verified = true;
      const summary = await (await report(request())).json();
      const inviteFor = (code: string) =>
        summary.invites.find(
          (i: { code_hash: string }) => i.code_hash === digest(code),
        );
      assert.equal(inviteFor(invalid).plan, null);
      assert.equal(inviteFor(promo).plan, "unlimited");
      assert.ok(
        summary.demand.some(
          (d: { guide: string; total: number }) =>
            d.guide === gearRequest.listing && d.total >= 1,
        ),
      );
      assert.ok(
        summary.requests.some((r: { id: string }) => r.id === requestId),
      );
      assert.ok(summary.members.some((m: { id: string }) => m.id === uid));
      assert.equal(
        (await manage(request({ action: "pause", id: uid }))).status,
        200,
      );
      assert.equal((await loadCatalog(slug)).rentals.length, 0);
      assert.equal(
        (await manage(request({ action: "restore", id: uid }))).status,
        200,
      );
      assert.equal((await loadCatalog(slug)).rentals.length, 1);
      sub.trial_end = now + 7 * 86400;
      await notify();
      await schedule();
      await schedule();
      await flush(uid);
      assert.equal(
        events.filter((e) => e.subject.includes("ending")).length,
        1,
      );
      assert.ok(
        events.some(
          (e) =>
            e.subject.includes("ending") && e.text.includes("$200 per year"),
        ),
      );
      sub.status = "active";
      await notify();
      assert.equal((await findHost(uid))?.paid, true);
      sub.status = "canceled";
      await notify();
      await assert.rejects(validatePromo(uid, promo));
      assert.equal((await loadCatalog(slug)).rentals.length, 0);
      assert.equal((await (await preview(request())).json()).rentals.length, 1);
      await enqueue("welcome", uid);
      await Promise.all([flush(uid), flush(uid)]);
      assert.equal(
        events.filter((e) => e.subject.includes("account is ready")).length,
        1,
      );
    } finally {
      await db`delete from hag.mail where recipient_id=${uid}`;
      await db`delete from hag.activity where scope=${uid}`;
      await db`delete from hag.requests where id in (${requestId},${gearRequestId})`;
      await db`delete from hag.moderation where target=${uid} or target in (select code_hash from hag.invites where email in (${email},${login}))`;
      await db`delete from hag.invites where email in (${email},${login})`;
      await db`delete from hag.members where id=${uid}`;
      await db`delete from hag.hosts where id=${uid}`;
      await db.end();
    }
  },
);
