import test from "node:test";
import assert from "node:assert/strict";

test("consent gates the tag, page views omit private URL data, and withdrawal stops events", async (t) => {
  const saved = new Map<string, string>();
  const store = {
    getItem: (k: string) => saved.get(k),
    setItem: (k: string, v: string) => saved.set(k, v),
  };
  const here = new URL(
    "https://www.homeawaygear.com/hosts?utm_source=invite&utm_campaign=founding&email=private@example.org#invite=private_token",
  );
  const scripts: { src: string }[] = [];
  const w = { dataLayer: [] as ArrayLike<unknown>[] };
  const globals = {
    window: w,
    location: here,
    localStorage: store,
    sessionStorage: store,
    document: {
      createElement: () => ({}),
      head: { appendChild: (s: { src: string }) => scripts.push(s) },
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  const old = process.env.NEXT_PUBLIC_GA_ID;
  process.env.NEXT_PUBLIC_GA_ID = "G-TEST123456";
  t.after(() => {
    if (old === undefined) delete process.env.NEXT_PUBLIC_GA_ID;
    else process.env.NEXT_PUBLIC_GA_ID = old;
  });
  const send = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("{}"),
  );
  const { observe, campaign, track } = await import("../src/lib/analytics");
  observe("/hosts");
  assert.equal(scripts.length, 0);
  assert.equal(send.mock.callCount(), 0);
  store.setItem("hag-measure", "yes");
  observe("/admin");
  observe("/preview");
  assert.equal(scripts.length, 0);
  observe("/hosts");
  assert.deepEqual(campaign(), { source: "invite", campaign: "founding" });
  here.href = "https://www.homeawaygear.com/p/private-name?query=private_query";
  observe("/p/private-name");
  assert.equal(scripts.length, 1);
  assert.match(scripts[0].src, /G-TEST123456/);
  const calls = w.dataLayer.map((a) => Array.from(a));
  assert.equal(calls[0][0], "set");
  assert.equal((calls[0][1] as Record<string, unknown>).send_page_view, false);
  assert.equal(calls.filter((c) => c[1] === "page_view").length, 2);
  assert.equal(calls.filter((c) => c[1] === "host_visit").length, 1);
  assert.doesNotMatch(JSON.stringify(calls), /private|example\.org|#invite/);
  store.setItem("hag-measure", "no");
  observe("/hosts");
  track("sign_up");
  assert.equal(w.dataLayer.length, calls.length);
  assert.equal(send.mock.callCount(), 1);
});
