import test from "node:test";
import assert from "node:assert/strict";
import { catalogCache } from "../src/lib/catalog-cache";

test("home visits share one catalog until the publication revision changes", async () => {
  let reads = 0;
  const catalog = catalogCache(async () => ++reads);
  assert.deepEqual(await Promise.all([catalog("1"), catalog("1")]), [1, 1]);
  assert.equal(await catalog("1"), 1);
  assert.equal(await catalog("2"), 2);
  assert.equal(reads, 2);
});

test("a failed query never replaces the next attempt with a cached error", async () => {
  let reads = 0;
  const catalog = catalogCache(async () => {
    if (++reads === 1) throw new Error("network");
    return "ready";
  });
  await assert.rejects(catalog("first"), /network/);
  assert.equal(await catalog("first"), "ready");
});

test("an expired snapshot refreshes even after an out-of-band edit", async () => {
  let reads = 0;
  const catalog = catalogCache(async () => ++reads, 0);
  assert.equal(await catalog("same"), 1);
  assert.equal(await catalog("same"), 2);
});
