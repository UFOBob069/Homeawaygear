import test from "node:test";
import assert from "node:assert/strict";
import {
  GET as list,
  POST as manage,
} from "../src/app/api/owner/recruitment/route";
import { GET as ownerReport } from "../src/app/api/owner/route";
import { POST as launch } from "../src/app/api/launch/route";
import { version } from "../src/lib/policies";
import { key, sqlDB } from "../src/lib/pg";
import { getAdminAuth } from "../src/lib/firebase-admin";
import { flushFollowUps, optOut } from "../src/lib/outreach";
import { invitationCopy, type Prospect } from "../src/lib/recruitment";
import { makeInvitation, type MailPreview } from "../src/lib/invite-email";

const supplier = { business: "Kite & Kayak", contact: "Liz", city: "Austin" };
test("follow-ups preserve the invitation and adapt the final countdown to the code deadline", () => {
  const data = {
    ...supplier,
    ...invitationCopy(supplier),
    email: "liz@example.com",
    address: "Test address",
    code: "HAG-ABCDEF123456",
    id: "a".repeat(32),
    optout: "token",
    expires: "2027-01-16T18:00:00Z",
  };
  const original = makeInvitation(data);
  for (const [daysLeft, match] of [
    [10, /10 days left/],
    [3, /3 days left/],
    [1, /1 day left/],
    [0, /expires today/],
  ] as const) {
    const email = makeInvitation({ ...data, followUp: { step: 2, daysLeft } });
    assert.match(email.subject, match);
    assert.ok(email.text.includes(original.url));
    assert.ok(email.html.includes(original.url.replaceAll("&", "&amp;")));
    for (const part of [email.text, email.html]) {
      assert.ok(
        part.includes(original.redeemBy) &&
          part.includes(original.code) &&
          part.includes(original.unsubscribe),
      );
      assert.doesNotMatch(part, /{{|WHAT IS HOMEAWAYGEAR|What is HomeAwayGear/);
      assert.match(part, /90 days/);
    }
    assert.match(email.html, /Kite &amp; Kayak/);
    assert.equal(
      email.text.split("\n--\n")[1],
      original.text.split("\n--\n")[1],
    );
  }
});

const url = process.env.HAG_DATABASE_URL;
const local =
  !!url &&
  new URL(url).hostname === "127.0.0.1" &&
  process.env.HAG_TEST_DB === "true" &&
  process.env.FIREBASE_ADMIN_PROJECT_ID?.startsWith("demo-");

test(
  "automatic invite reminders use the first successful send, log once, and stop for ineligible suppliers",
  { skip: !local },
  async (t) => {
    const db = sqlDB(),
      uid = key(),
      owner = uid + "@example.test";
    const identity = {
      uid,
      email: owner,
      email_verified: true,
      auth_time: Date.now() / 1000,
    };
    t.mock.method(getAdminAuth(), "verifyIdToken", async () => identity);
    Object.assign(process.env, {
      HAG_ADMINS: owner,
      RESEND_API_KEY: "fixture",
      HAG_INVITE_SECRET: key(),
      HAG_RECRUITING_ADDRESS: "Example office",
    });
    const sent: {
      key: string;
      to: string[];
      headers: Record<string, string>;
      subject: string;
      text: string;
      html: string;
      from: string;
      reply_to: string;
    }[] = [];
    let fail = false;
    t.mock.method(
      globalThis,
      "fetch",
      async (endpoint: string, options: RequestInit) => {
        assert.equal(endpoint, "https://api.resend.com/emails");
        sent.push({
          ...JSON.parse(String(options.body)),
          key: new Headers(options.headers).get("Idempotency-Key"),
        });
        if (fail) throw Error("ambiguous response");
        return Response.json({ id: "mock" });
      },
    );
    const req = (body?: object) =>
      new Request("http://localhost/api/test", {
        method: body ? "POST" : "GET",
        body: JSON.stringify(body),
        headers: {
          authorization: "Bearer fixture",
          "content-type": "application/json",
        },
      });
    const post = async (data: object) => {
      const res = await manage(req(data)),
        out = await res.json();
      assert.equal(res.status, 200, out.error);
      return out;
    };
    const contacts: string[] = [];
    const draft = async (enabled = true) => {
      const email = key() + "@example.test";
      const { id: contact } = await post({
        ...supplier,
        email,
        action: "save",
        notes: "",
        followUp: null,
        permission: "Requested a test invitation",
      });
      contacts.push(contact);
      const options = { action: "draft", contact, ...invitationCopy(supplier) };
      const preview: MailPreview = await post(
        enabled ? options : { ...options, followUps: false },
      );
      assert.equal(preview.followUps, enabled);
      return { contact, email, preview, id: preview.id, options };
    };
    type Fixture = Awaited<ReturnType<typeof draft>>;
    const send = (x: Fixture, mail = x.preview) =>
      post({
        action: mail.resend ? "resend" : "send",
        contact: x.contact,
        id: x.id,
        fingerprint: mail.fingerprint,
        confirmed: true,
      });
    const jobs = async (x: Fixture) =>
      db`select * from hag.mail where recipient_id=${x.id} order by kind`;
    const force = async (x: Fixture, step: number) =>
      db`update hag.mail set due=now()-interval '1 minute' where id=${"invite-follow-up-" + step + "-" + x.id}`;
    const row = async (x: Fixture): Promise<Prospect> =>
      (await (await list(req())).json()).rows.find(
        (p: Prospect) => p.id === x.contact,
      );
    const states = async (x: Fixture) => (await jobs(x)).map((j) => j.state);
    try {
      const a = await draft();
      assert.deepEqual(await states(a), ["draft", "draft"]);
      await flushFollowUps();
      assert.equal(sent.length, 0);
      const first = await send(a);
      const start = new Date(first.sent_at);
      const calendar = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Chicago",
      });
      const day0 = Date.parse(calendar.format(start));
      const initial = await jobs(a);
      assert.deepEqual(
        initial.map((j) => j.state),
        ["scheduled", "scheduled"],
      );
      assert.deepEqual(
        initial.map(
          (j) => (Date.parse(calendar.format(j.due)) - day0) / 86400000,
        ),
        [10, 20],
      );
      const resent = await post({
        action: "preview-resend",
        contact: a.contact,
        id: a.id,
      });
      await send(a, resent);
      assert.deepEqual(await jobs(a), initial);
      await flushFollowUps();
      assert.equal(sent.length, 2);
      await force(a, 1);
      await Promise.all([flushFollowUps(), flushFollowUps()]);
      assert.equal(sent.length, 3);
      assert.deepEqual(await states(a), ["sent", "scheduled"]);
      assert.deepEqual(
        (await row(a)).followUps?.map((j) => j.state),
        ["sent", "scheduled"],
      );
      await db`update hag.invites set expires=now()+interval '10 days' where email=${a.email}`;
      await force(a, 2);
      await flushFollowUps();
      await flushFollowUps();
      assert.equal(sent.length, 4);
      assert.deepEqual(await states(a), ["sent", "sent"]);
      assert.match(sent[2].subject, /quick follow-up/);
      assert.match(sent[3].subject, /10 days left/);
      for (const m of sent.slice(2)) {
        assert.deepEqual(m.to, [a.email]);
        assert.equal(m.from, a.preview.from);
        assert.equal(m.reply_to, a.preview.reply);
        assert.ok(
          m.text.includes(a.preview.url) &&
            m.html.includes(a.preview.url.replaceAll("&", "&amp;")),
        );
        assert.deepEqual(m.headers, sent[0].headers);
        assert.ok(
          m.text.includes(a.preview.code) && m.html.includes(a.preview.code),
        );
        assert.match(m.html, /Kite &amp; Kayak/);
        assert.doesNotMatch(m.text + m.html, /{{/);
      }
      assert.notEqual(sent[2].key, sent[3].key);
      const report = await (await ownerReport(req())).json();
      assert.equal(
        report.followUps.filter(
          (j: { email: string; state: string; completed: string }) =>
            j.email === a.email && j.state === "sent" && j.completed,
        ).length,
        2,
      );
      const off = await draft(false);
      assert.equal((await row(off)).autoFollowUps, false);
      await send(off);
      assert.deepEqual(await states(off), ["off", "off"]);
      const toggle = await draft();
      const updated = await post({ ...toggle.options, followUps: false });
      assert.notEqual(updated.fingerprint, toggle.preview.fingerprint);
      assert.equal(
        (
          await manage(
            req({
              action: "send",
              contact: toggle.contact,
              id: toggle.id,
              fingerprint: toggle.preview.fingerprint,
              confirmed: true,
            }),
          )
        ).status,
        409,
      );
      await send(toggle, updated);
      assert.deepEqual(await states(toggle), ["off", "off"]);
      for (const reason of [
        "unsubscribe",
        "admin",
        "signup",
        "trial",
        "expired",
        "revoked",
      ]) {
        const x = await draft();
        await send(x);
        await force(x, 1);
        if (reason === "unsubscribe")
          assert.equal(
            await optOut(x.preview.unsubscribe.split("/").pop()!),
            true,
          );
        if (reason === "admin")
          await post({ action: "suppress", id: x.contact });
        if (reason === "signup") {
          identity.email = x.email;
          assert.equal(
            (await launch(req({ action: "join", version }))).status,
            200,
          );
          identity.email = owner;
        }
        if (reason === "trial")
          await db`update hag.invites set used_at=now(),redeemed=${key()} where email=${x.email}`;
        if (reason === "expired")
          await db`update hag.invites set expires=now()-interval '1 hour' where email=${x.email}`;
        if (reason === "revoked")
          await db`update hag.invites set canceled=true where email=${x.email}`;
        const before: number = sent.length;
        await flushFollowUps();
        assert.equal(sent.length, before, reason);
        assert.deepEqual(await states(x), ["canceled", "canceled"], reason);
      }
      const late = await draft();
      await send(late);
      await force(late, 1);
      await force(late, 2);
      await flushFollowUps();
      assert.deepEqual(await states(late), ["skipped", "sent"]);
      const error = await draft();
      await send(error);
      await force(error, 1);
      fail = true;
      const prior = sent.length;
      await flushFollowUps();
      await flushFollowUps();
      assert.equal(sent.length, prior + 1);
      assert.deepEqual(await states(error), ["uncertain", "scheduled"]);
      await post({ action: "suppress", id: error.contact });
      assert.deepEqual(await states(error), ["uncertain", "canceled"]);
    } finally {
      if (contacts.length) {
        await db`delete from hag.mail where recipient_id in (select id from hag.outreach where prospect in ${db(contacts)})`;
        await db`update hag.prospects set unsubscribed_at=now() where id in ${db(contacts)}`;
      }
      await db`delete from hag.members where id=${uid}`;
      await db.end();
    }
  },
);
