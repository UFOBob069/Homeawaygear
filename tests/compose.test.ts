import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../src/app/api/owner/email/route";
import {
  GET as unsubscribePage,
  POST as unsubscribe,
} from "../src/app/api/unsubscribe/[token]/route";
import { emailInput, stopNotes } from "../src/lib/admin-email";
import { getAdminAuth } from "../src/lib/firebase-admin";
import { sqlDB, key } from "../src/lib/pg";
import { replyAddress } from "../src/lib/recruitment";

const url = process.env.HAG_DATABASE_URL;
const local =
  !!url &&
  ["127.0.0.1", "localhost"].includes(new URL(url).hostname) &&
  process.env.HAG_TEST_DB === "true" &&
  process.env.FIREBASE_ADMIN_PROJECT_ID?.startsWith("demo-");
const compose = {
  action: "preview",
  to: "contact@example.test",
  subject: "Your gear question",
  body: "Here are the details.",
};
const endpoint = "http://localhost/api/owner/email";
test("admin email is private and allows exactly one address and a single-line subject", async () => {
  assert.equal((await GET(new Request(endpoint))).status, 401);
  assert.equal(
    (await POST(new Request(endpoint, { method: "POST" }))).status,
    401,
  );
  assert.ok(emailInput.safeParse(compose).success);
  for (const patch of [
    { to: "a@example.org,b@example.org" },
    { to: ["a@example.org"] },
    { subject: "Hi\r\nBcc: x@example.org" },
    { body: " " },
    { body: "x".repeat(10001) },
    { from: "new@example.com" },
    { cc: "x@example.com" },
    { action: "send", confirmed: true },
  ]) {
    assert.ok(!emailInput.safeParse({ ...compose, ...patch }).success);
  }
});

test(
  "one-off email checks permission, binds the reviewed content, sends once and handles opt-outs",
  { skip: !local },
  async (t) => {
    const db = sqlDB(),
      uid = key(),
      owner = uid + "@example.test",
      to = key() + "@example.test",
      crm = key() + "@example.test",
      requestId = key();
    Object.assign(process.env, {
      HAG_ADMINS: owner,
      HAG_INVITE_SECRET: key(),
      HAG_RECRUITING_ADDRESS: "Test office",
      RESEND_API_KEY: "fixture",
    });
    const session = {
      uid,
      email: owner,
      email_verified: true,
      auth_time: Date.now() / 1000,
    };
    t.mock.method(getAdminAuth(), "verifyIdToken", async () => session);
    const messages: { id: string; body: Record<string, unknown> }[] = [];
    let timeout = false;
    t.mock.method(
      globalThis,
      "fetch",
      async (url: string, init: RequestInit) => {
        assert.equal(url, "https://api.resend.com/emails");
        const id = new Headers(init.headers).get("Idempotency-Key")!;
        messages.push({ id, body: JSON.parse(String(init.body)) });
        if (timeout) throw Error("timeout");
        return Response.json({ id: "accepted" });
      },
    );
    const req = (input?: object) =>
      new Request(endpoint, {
        method: input ? "POST" : "GET",
        body: JSON.stringify(input),
        headers: {
          authorization: "Bearer fixture",
          "Content-Type": "application/json",
        },
      });
    const post = (input: object) => POST(req(input));
    const history = async () => (await GET(req())).json();
    const draft = {
      ...compose,
      to,
      body: "Hi there!\n\nYour trip details <b>plain</b>.",
    };
    const preview = async (input: object) => {
      const response = await post(input);
      assert.equal(response.status, 200);
      return response.json();
    };
    try {
      session.email = to;
      assert.equal((await GET(req())).status, 403);
      assert.equal((await post(draft)).status, 403);
      session.email = owner;
      session.email_verified = false;
      assert.equal((await post(draft)).status, 403);
      session.email_verified = true;
      const note = await preview(draft);
      const send = {
        ...draft,
        action: "send",
        ticket: note.ticket,
        confirmed: true,
      };
      assert.equal((await post({ ...send, confirmed: false })).status, 400);
      for (const change of [
        { to: crm },
        { subject: "changed" },
        { body: "changed" },
        { ticket: { ...note.ticket, issued: Date.now() - 3600000 } },
      ]) {
        assert.equal((await post({ ...send, ...change })).status, 409);
      }
      session.uid = key();
      assert.equal((await post(send)).status, 409);
      session.uid = uid;
      assert.equal(messages.length, 0);
      const responses = await Promise.all([post(send), post(send)]);
      assert.ok(responses.some((r) => r.status === 200));
      assert.equal((await post(send)).status, 200);
      assert.equal(messages.length, 1);
      assert.deepEqual(messages[0].body, note.payload);
      assert.equal(
        note.payload.from,
        "David at HomeAwayGear <david@notify.homeawaygear.com>",
      );
      assert.equal(note.payload.reply_to, replyAddress);
      assert.deepEqual(note.payload.to, [to]);
      assert.ok(note.payload.text.startsWith(draft.body));
      assert.match(note.payload.text, /Test office/);
      assert.ok(!note.payload.text.includes("HAG-") && !note.payload.html);
      assert.equal(
        note.payload.headers["List-Unsubscribe-Post"],
        "List-Unsubscribe=One-Click",
      );
      const sent = await history();
      assert.ok(
        sent.recent.some(
          (r: { email: string; status: string }) =>
            r.email === to && r.status === "sent",
        ),
      );
      assert.ok(!JSON.stringify(sent).includes("Your trip details"));
      const [count] =
        await db`select count(*) as n from hag.invites where email=${to}`;
      assert.equal(Number(count.n), 0);
      const pending = await preview(draft);
      const token = note.payload.text.split("/").pop();
      assert.equal(unsubscribePage().status, 200);
      assert.equal(await stopNotes("note-not-real"), false);
      const response = await unsubscribe(req({}), {
        params: Promise.resolve({ token }),
      });
      assert.match(await response.text(), /You’re unsubscribed/);
      assert.equal(
        (await post({ ...send, ticket: pending.ticket })).status,
        409,
      );
      assert.equal((await post(draft)).status, 409);
      assert.equal(messages.length, 1);

      await db`insert into hag.prospects(id,email,business,actor) values (${key()},${crm},'Test supplier',${uid})`;
      const reply = { ...draft, to: crm, requestId };
      assert.equal((await post({ ...draft, to: crm })).status, 409);
      assert.equal((await post(reply)).status, 409);
      await db`insert into hag.requests(id,kind,email,message) values (${requestId},'support',${crm},'I asked for help')`;
      const answer = await preview(reply);
      const respond = {
        ...reply,
        action: "send",
        ticket: answer.ticket,
        confirmed: true,
      };
      timeout = true;
      assert.equal((await post(respond)).status, 503);
      assert.ok(
        (await history()).recent.some(
          (r: { email: string; status: string }) =>
            r.email === crm && r.status === "uncertain",
        ),
      );
      timeout = false;
      assert.equal((await post(respond)).status, 200);
      assert.equal(messages[1].id, messages[2].id);
      assert.ok(await stopNotes(messages[2].id));
      assert.equal((await post(reply)).status, 409);
    } finally {
      await db`delete from hag.moderation where actor=${uid}`;
      await db`delete from hag.requests where id=${requestId}`;
      await db.end();
    }
  },
);
