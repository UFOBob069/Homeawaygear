import test from "node:test";
import assert from "node:assert/strict";
import {
  GET as list,
  POST as manage,
} from "../src/app/api/owner/recruitment/route";
import { POST as requestInvite } from "../src/app/api/invite/route";
import {
  GET as page,
  POST as unsubscribe,
} from "../src/app/api/unsubscribe/[token]/route";
import { POST as launch } from "../src/app/api/launch/route";
import { version } from "../src/lib/policies";
import { key, sqlDB } from "../src/lib/pg";
import { getAdminAuth } from "../src/lib/firebase-admin";
import {
  invitationCopy,
  invitationPayload,
  makeInvitation,
  stage,
  type Prospect,
} from "../src/lib/recruitment";
import { seasonLabel, publicWebsite, inSeason } from "../src/lib/shop";
import { itemSchema } from "../src/lib/item-schema";
import { samples } from "../src/lib/samples";
import { filterRentals, defaultFilters } from "../src/lib/directory";
test("shops support recurring seasons, sold out listings and safe links", () => {
  assert.equal(
    publicWebsite("rental.example.com/products"),
    "https://rental.example.com/products",
  );
  for (const input of [
    "javascript:alert(1)",
    "mailto:owner@example.org",
    "https://unsafe@example.org",
    "https://localhost",
    "https://127.0.0.1",
    "//unsafe.com",
    "https://shop.example.com/owner%40a.com",
  ])
    assert.equal(publicWebsite(input), "");
  assert.equal(seasonLabel([11, 12, 1, 2]), "Jan–Feb, Nov–Dec");
  assert.equal(inSeason([11, 12, 1], "2027-11-09", "2028-01-01"), true);
  assert.equal(inSeason([11, 1], "2027-11-09", "2028-01-01"), false);
  assert.equal(inSeason([11, 12], "2027-11-09", "2028-11-09"), false);
  const item = { ...samples[0], season: [5, 6], soldOut: true };
  assert.equal(filterRentals([item], defaultFilters, []).length, 0);
  assert.equal(filterRentals([item], defaultFilters, [], true).length, 1);
  assert.equal(
    filterRentals([item], { ...defaultFilters, saved: true }, [item.id]).length,
    1,
  );
  assert.equal(
    filterRentals([item], { ...defaultFilters, from: "2027-05-05" }, [], true)
      .length,
    0,
  );
  assert.equal(
    filterRentals(
      [{ ...item, soldOut: false }],
      { ...defaultFilters, from: "2027-06-05", to: "2027-07-01" },
      [],
    ).length,
    0,
  );
  const fields = {
    ...item,
    dailyPrice: 0,
    photos: [],
    bundleTags: [],
    blockedFrom: "",
    blockedTo: "",
  };
  assert.ok(itemSchema.safeParse(fields).success);
  for (const season of [[0], [13], [1, 1]])
    assert.ok(!itemSchema.safeParse({ ...fields, season }).success);
});
const url = process.env.HAG_DATABASE_URL,
  local =
    !!url &&
    ["127.0.0.1", "localhost"].includes(new URL(url).hostname) &&
    process.env.HAG_TEST_DB === "true" &&
    process.env.FIREBASE_ADMIN_PROJECT_ID?.startsWith("demo-");
test("the owner sample uses the invitation sender with an inert link, escaped copy and no redemption", () => {
  const details = {
    ...invitationCopy({
      contact: "Sarah",
      business: "Seaside Rentals",
      city: "Miami",
    }),
    email: "owner@example.com",
    address: "Test office",
    sample: true as const,
  };
  const mail = makeInvitation(details),
    payload = invitationPayload(mail);
  assert.deepEqual(payload.to, [details.email]);
  assert.ok(payload.text.includes("\n\nDavid\nHomeAwayGear\n"));
  assert.ok(payload.html.includes("David<br>HomeAwayGear<br>"));
  assert.doesNotMatch(payload.text + payload.html, /David Eagan/i);
  assert.match(payload.text, /Eagan Digital LLC/);
  assert.equal(payload.subject, "[Test] An invitation for Seaside Rentals");
  assert.match(payload.text, /Hi Sarah,\n\nI’m David/);
  assert.ok(
    payload.text.includes("visiting Miami") &&
      payload.text.includes("90 days") &&
      payload.html.includes("$100/year"),
  );
  assert.equal(mail.url, "https://www.homeawaygear.com/p/sun-coast");
  assert.ok(
    !payload.headers &&
      !payload.html.includes("#promo") &&
      !payload.text.includes("HAG-"),
  );
  const escaped = makeInvitation({
    ...details,
    intro: "Hi <img src=x> & friends!",
    address: "<script>",
  });
  assert.ok(
    !escaped.html.includes("<img") &&
      !escaped.html.includes("<script>") &&
      escaped.html.includes("&amp; friends!"),
  );
});
test(
  "recruitment requires consent and preview, sends once, matches signups, honors opt-outs",
  { skip: !local },
  async (t) => {
    const db = sqlDB(),
      uid = key(),
      owner = key() + "@example.com",
      email = uid + "@example.com";
    const identity = {
      uid,
      email: owner,
      email_verified: true,
      auth_time: Date.now() / 1000,
    };
    t.mock.method(getAdminAuth(), "verifyIdToken", async () => identity);
    const messages: {
      text: string;
      html: string;
      from: string;
      subject: string;
      reply_to: string;
      to: string[];
      headers: Record<string, string>;
    }[] = [];
    t.mock.method(
      globalThis,
      "fetch",
      async (address: string, options: RequestInit) => {
        assert.equal(address, "https://api.resend.com/emails");
        messages.push(JSON.parse(String(options.body)));
        return Response.json({ id: "mock" });
      },
    );
    Object.assign(process.env, {
      HAG_ADMINS: owner,
      INQUIRY_FROM: owner,
      HAG_RECRUITING_ADDRESS: "Example office",
      RESEND_API_KEY: "fixture",
      HAG_INVITE_SECRET: key(),
    });
    const req = (body?: unknown) =>
      new Request("http://localhost/api/test", {
        method: body ? "POST" : "GET",
        body: JSON.stringify(body),
        headers: {
          authorization: "Bearer fixture",
          "x-forwarded-for": uid,
          "content-type": "application/json",
        },
      });
    const p = {
      email,
      business: "Seaside Rentals",
      contact: "Max",
      city: "Miami",
    };
    const current = async (): Promise<Prospect> => {
      const r = await list(req());
      assert.equal(r.status, 200);
      return (await r.json()).rows.find((v: Prospect) => v.email === email);
    };
    try {
      assert.equal((await list(new Request("http://localhost"))).status, 401);
      assert.equal(
        (
          await (
            await manage(req({ action: "import", contacts: [p, p] }))
          ).json()
        ).added,
        1,
      );
      const contact = (await current()).id;
      const write = {
        action: "draft",
        contact,
        ...invitationCopy(p),
      };
      assert.equal((await manage(req(write))).status, 409);
      assert.equal(
        (await requestInvite(req({ ...p, company_site: "" }))).status,
        400,
      );
      const ask = { ...p, company_site: "", consent: "yes" };
      assert.equal((await requestInvite(req(ask))).status, 200);
      assert.equal(stage(await current()), "Ready to invite");
      assert.equal(
        (
          await manage(
            req({
              ...p,
              id: contact,
              action: "save",
              notes: "Call back",
              followUp: "2027-01-01",
            }),
          )
        ).status,
        200,
      );
      const original = await (await manage(req(write))).json();
      const mail = await (
        await manage(req({ ...write, intro: "Hi Max, welcome!" }))
      ).json();
      assert.equal(mail.code, original.code);
      assert.match(mail.code, /^HAG-[A-F0-9]{12}$/);
      assert.ok(
        mail.text.includes(mail.code) &&
          mail.text.includes("Example office") &&
          mail.text.includes("free on any plan") &&
          mail.text.includes("Starter $5/month or $50/year") &&
          mail.text.includes("Plus $10/month or $100/year") &&
          mail.text.includes("Unlimited $20/month or $200/year") &&
          mail.text.includes("&ref=" + mail.id),
      );
      assert.equal(messages.length, 0);
      const send = {
        action: "send",
        contact,
        id: mail.id,
        confirmed: true,
        fingerprint: mail.fingerprint,
      };
      assert.equal(
        (await manage(req({ ...send, fingerprint: original.fingerprint })))
          .status,
        409,
      );
      const results = await Promise.all([manage(req(send)), manage(req(send))]);
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
      assert.equal(messages.length, 1);
      assert.deepEqual(messages[0].to, [email]);
      assert.equal(
        messages[0].headers["List-Unsubscribe"],
        "<" + mail.unsubscribe + ">",
      );
      assert.equal(messages[0].text, mail.text);
      assert.equal(
        messages[0].from,
        "David at HomeAwayGear <david@notify.homeawaygear.com>",
      );
      assert.equal(messages[0].reply_to, "david@homeawaygear.com");
      assert.equal(messages[0].subject, "An invitation for Seaside Rentals");
      assert.ok(messages[0].html.includes(mail.url.replaceAll("&", "&amp;")));
      assert.ok(
        messages[0].html.includes(mail.unsubscribe) &&
          messages[0].html.includes("Hi Max, welcome!"),
      );
      assert.equal(stage(await current()), "Sent");
      identity.email = email;
      assert.equal((await manage(req(write))).status, 403);
      const join = { action: "join", version, ref: mail.id, code: mail.code };
      assert.equal((await launch(req({ ...join, code: "wrong" }))).status, 200);
      identity.email = owner;
      assert.ok(!(await current()).signup_at);
      identity.email = email;
      assert.equal((await launch(req(join))).status, 200);
      identity.email = owner;
      assert.equal(stage(await current()), "Signed up via email");
      const token = mail.unsubscribe.split("/").pop();
      assert.equal(page().status, 200);
      assert.ok(!(await current()).unsubscribed_at);
      assert.equal(
        (await unsubscribe(req({}), { params: Promise.resolve({ token }) }))
          .status,
        200,
      );
      await requestInvite(req(ask));
      assert.equal(stage(await current()), "Opted out");
      assert.equal((await current()).follow_up, null);
      assert.equal((await manage(req(write))).status, 409);
    } finally {
      await db`delete from hag.members where id=${uid}`;
      await db.end();
    }
  },
);
