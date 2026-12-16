import test from "node:test";
import assert from "node:assert/strict";
import { parseInventory, template } from "../src/lib/import";
import { key, sqlDB, findHost } from "../src/lib/pg";
import { lockCheckout } from "../src/lib/pg-billing";
import {
  admin,
  issueInvite,
  requestCode,
  confirmAddress,
  redeem,
  checkPublication,
} from "../src/lib/launch";
import { getAdminAuth } from "../src/lib/firebase-admin";
import { version } from "../src/lib/policies";
import { loadCatalog } from "../src/lib/catalog";
import { enqueue, flush, schedule } from "../src/lib/mail";
import { POST as bulk } from "../src/app/api/import/route";
import { GET as preview } from "../src/app/api/preview/route";
import { GET as report, POST as manage } from "../src/app/api/owner/route";
import { POST as help } from "../src/app/api/support/route";
import { POST as activity } from "../src/app/api/activity/route";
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
test(
  "verified invitations, private drafts, imports, reports, moderation, expiration and delivery",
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
    let requestId = "";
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
      const invitation = await issueInvite("owner", email, "plus");
      await assert.rejects(issueInvite("owner", email, "plus"));
      await lockCheckout(uid, key(), 5);
      await assert.rejects(redeem(uid, invitation), /Checkout is opening/);
      await db`update hag.checkout set expires=0,session_id='fixture' where host_id=${uid}`;
      await assert.rejects(
        redeem(uid, invitation, async () => false),
        /payment may have completed/,
      );
      const abandon = async (session: string, owner: string) => {
        assert.equal(session, "fixture");
        assert.equal(owner, uid);
        return true;
      };
      const claims = await Promise.allSettled([
        redeem(uid, invitation, abandon),
        redeem(uid, invitation, abandon),
      ]);
      assert.equal(claims.filter((r) => r.status === "fulfilled").length, 1);
      await assert.rejects(
        lockCheckout(uid, key(), 5),
        /founding offer was activated/,
      );
      assert.equal(
        (await db`select 1 from hag.checkout where host_id=${uid}`).length,
        0,
      );
      const trial = (await findHost(uid))!;
      assert.equal(trial.plan, "plus");
      assert.equal(trial.published, true);
      assert.equal(trial.stripeCustomerId, null);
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
      identity.email = login;
      assert.equal((await report(request())).status, 403);
      identity.email_verified = true;
      const summary = await (await report(request())).json();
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
      await db`update hag.members set trial_end=now()+interval '7 days' where id=${uid}`;
      await schedule();
      await schedule();
      await flush(uid);
      assert.equal(
        events.filter((e) => e.subject.includes("ending")).length,
        1,
      );
      await db`update hag.members set trial_end=now()-interval '1 day' where id=${uid}`;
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
      await db`delete from hag.requests where id=${requestId}`;
      await db`delete from hag.moderation where target=${uid} or target in (select code_hash from hag.invites where email=${email})`;
      await db`delete from hag.invites where email=${email}`;
      await db`delete from hag.members where id=${uid}`;
      await db`delete from hag.hosts where id=${uid}`;
      await db.end();
    }
  },
);
