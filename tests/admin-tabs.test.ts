import test from "node:test";
import assert from "node:assert/strict";
import { tabs, adminTab, adminUrl } from "../src/lib/admin-tabs";

test("all dashboard views survive login, refresh and direct navigation", () => {
  assert.deepEqual(Object.values(tabs), [
    "Suppliers",
    "Recruitment",
    "Requests",
    "Compose email",
    "Promo codes",
    "Inventory",
    "Activity",
    "Delivery",
  ]);
  for (const key of Object.keys(tabs)) {
    const login = new URL(
      adminUrl("#" + key, true),
      "https://www.homeawaygear.com",
    );
    assert.equal(login.pathname + login.search, "/login?next=admin");
    const dashboard = new URL(adminUrl(login.hash), login);
    assert.equal(dashboard.pathname, "/admin");
    assert.equal(adminTab(dashboard.hash), key);
  }
});
test("unknown anchors cannot redirect the admin login", () => {
  for (const hash of [
    "#https://example.com",
    "#constructor",
    "#__proto__",
    "#promo=HAG-bad",
    "",
    "#activity?next=external",
  ])
    assert.equal(adminUrl(hash), "/admin");
});
