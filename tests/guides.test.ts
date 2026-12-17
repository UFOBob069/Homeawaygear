import test from "node:test";
import assert from "node:assert/strict";
import { guides, sitemapPaths, selectGuide, cityKey } from "../src/lib/guides";
import { samples } from "../src/lib/samples";
import { categories } from "../src/lib/directory";
import { pageMeta, jsonLd, origin } from "../src/lib/seo";
test("the sitemap contains substantive guides even before the first supplier joins", () => {
  const paths = sitemapPaths(samples);
  assert.equal(paths.length, new Set(paths).size);
  assert.equal(guides.length, categories.length - 1);
  assert.ok(
    paths.includes("/about") && paths.includes("/rentals/orlando-fl/baby-gear"),
  );
  for (const url of paths) {
    assert.doesNotMatch(
      url,
      /^\/(api|p\/|dashboard|invite|login|signup|admin|preview)/,
    );
    if (url.startsWith("/rentals")) {
      const info = selectGuide(samples, url.split("/").slice(2));
      assert.ok(info, url);
      assert.equal(info.rows.length, 0);
    }
  }
  assert.equal(
    selectGuide(samples, ["orlando-fl", "baby-gear"])?.title,
    "Baby gear rentals in Orlando, FL",
  );
  assert.equal(selectGuide(samples, ["orlando-fl", "bikes"]), undefined);
  assert.equal(
    selectGuide(samples, ["orlando-fl", "baby-gear", "extra"]),
    undefined,
  );
  assert.equal(selectGuide(samples, ["unknown"]), undefined);
});
test("live city and category pages follow published inventory and don't mix regions", () => {
  const bike = samples.find((i) => i.category === "Bikes")!;
  const first = {
    ...bike,
    host: {
      ...bike.host,
      name: "Example Store",
      slug: "first-shop",
      city: "Austin",
      state: "Texas",
      sample: false,
    },
  };
  const other = {
    ...first,
    host: { ...first.host, city: "Austin", state: "MN", slug: "other-shop" },
  };
  const unavailable = { ...first, soldOut: true, category: "Beach" };
  const items = [...samples, first, other, unavailable],
    paths = sitemapPaths(items);
  assert.equal(cityKey("Austin", "Texas"), "austin-tx");
  assert.equal(cityKey("San José", "CA"), "san-jose-ca");
  assert.ok(
    paths.includes("/rentals/austin-tx/bikes") &&
      paths.includes("/p/first-shop"),
  );
  assert.ok(
    !paths.includes("/rentals/austin-tx/beach-gear") &&
      !paths.includes("/p/sun-coast"),
  );
  assert.deepEqual(selectGuide(items, ["austin-tx", "bikes"])?.rows, [first]);
  assert.deepEqual(selectGuide(items, ["gear", "bikes"])?.rows, [first, other]);
});
test("share and canonical URLs are absolute, query-free and private pages stay out of the index", () => {
  const meta = pageMeta("/hosts", "Title", "Short description", {
    supplier: true,
  });
  assert.equal(meta.alternates?.canonical, origin + "/hosts");
  assert.equal(meta.openGraph?.url, origin + "/hosts");
  assert.equal(meta.twitter?.title, "Title");
  assert.ok(JSON.stringify(meta).includes("share-suppliers.jpg"));
  assert.ok(!jsonLd({ name: "</script>" }).includes("<"));
  assert.deepEqual(
    pageMeta("/invite", "Invitation", "Details", { privatePage: true }).robots,
    { index: false, follow: false },
  );
});
