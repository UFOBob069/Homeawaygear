import test from "node:test";
import assert from "node:assert/strict";
import { publicHost } from "../src/lib/catalog";
import { defaultFilters, filterRentals } from "../src/lib/directory";
import { comparison } from "../src/lib/earnings";
import { inquiryEmail, notifyHost } from "../src/lib/inquiry-email";
import { samples } from "../src/lib/samples";
import { validSpecs, fieldsFor } from "../src/lib/specs";
import { CATEGORIES, type Provider } from "../src/types";
test("inquiry email routes to the host, supports direct replies, and degrades to inbox-only", async (t) => {
  const oldFrom = process.env.INQUIRY_FROM,
    oldKey = process.env.RESEND_API_KEY;
  t.after(() => {
    if (oldFrom === undefined) delete process.env.INQUIRY_FROM;
    else process.env.INQUIRY_FROM = oldFrom;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = oldKey;
  });
  const lead = {
    customerName: "Traveler",
    destination: "Orlando",
    customerEmail: "guest@example.com",
    message: "Can I pick up Saturday?",
  };
  const recipient = "host@example.org";
  const calls = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 429 }),
  );
  const warn = t.mock.method(console, "warn", () => {});
  delete process.env.RESEND_API_KEY;
  await notifyHost("7", recipient, lead);
  assert.equal(calls.mock.callCount(), 0);
  process.env.INQUIRY_FROM = "inquiries@notify.example.org";
  process.env.RESEND_API_KEY = "placeholder";
  await notifyHost("7", recipient, lead);
  assert.equal(calls.mock.callCount(), 1);
  const [url, options] = calls.mock.calls[0].arguments;
  assert.equal(url, "https://api.resend.com/emails");
  assert.equal(
    new Headers(options?.headers).get("Idempotency-Key"),
    "inquiry-7",
  );
  const message = JSON.parse(String(options?.body));
  assert.deepEqual(message.to, [recipient]);
  assert.equal(message.reply_to, lead.customerEmail);
  assert.equal(warn.mock.callCount(), 1);
  assert.ok(!JSON.stringify(warn.mock.calls[0].arguments).includes(recipient));
});
test("every category offers searchable details and samples use the right fields", () => {
  for (const c of CATEGORIES) assert.ok(Object.keys(fieldsFor(c)).length >= 3);
  for (const item of samples)
    assert.equal(
      validSpecs(item.category, item.specs || {}),
      true,
      item.category,
    );
  assert.equal(
    validSpecs("Bikes", { Type: "Mountain bike", Gears: "21 speed" }),
    true,
  );
  assert.equal(validSpecs("Bikes", { Type: "Cooler" }), false);
  assert.equal(
    validSpecs("Outdoors", { Type: "Cooler", "Capacity (qt)": "-4" }),
    false,
  );
});
test("gear search combines city, extended ZIP, radius, type and brand", () => {
  const search = (f: Partial<typeof defaultFilters>) =>
    filterRentals(samples, { ...defaultFilters, ...f }, []);
  assert.equal(search({ what: "beach bike" })[0]?.name, "Beach cruiser bike");
  assert.equal(
    search({
      what: "45qt cooler",
      where: "92109-1234",
      specs: { Size: "Medium", Brand: "Yeti" },
    }).length,
    1,
  );
  assert.equal(search({ where: "92109", specs: { Size: "Large" } }).length, 0);
  assert.equal(
    search({ near: { lat: 32.793, lng: -117.25 }, radius: 5 }).length,
    3,
  );
});
test("contact details are private in previews and the Reply-To is the traveler", () => {
  const address = "secret@example.org";
  const host = publicHost({
    contactEmail: address,
    contactPhone: "12345678",
    serviceArea: { city: "Orlando", state: "FL", zipCodes: ["32801"] },
    businessName: "Local",
    description: "Hi " + address,
    deliveryHours: address,
  } as Provider);
  const json = JSON.stringify(host);
  assert.ok(
    !json.includes(address) &&
      !json.includes("12345678") &&
      !Object.hasOwn(host, "email"),
  );
  const msg = inquiryEmail(address, {
    customerName: "Pat",
    customerEmail: "guest@example.com",
    message: "By 8am?",
    destination: "Orlando",
  });
  assert.deepEqual(msg.to, [address]);
  assert.equal(msg.reply_to, "guest@example.com");
});
test("earnings subtract the monthly fee even at zero revenue", () => {
  assert.deepEqual(
    comparison(1000, "unlimited").map((r) => r.keep),
    [980, 900, 780],
  );
  assert.deepEqual(
    comparison(0, "starter").map((r) => r.keep),
    [-5, 0, 0],
  );
});
