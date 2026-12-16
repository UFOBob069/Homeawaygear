import { publicWebsite } from "./shop";
import { sqlDB, usePostgres, profile, gear } from "./pg";
import { getAdminDb, hasDatabase } from "./firebase-admin";
import { active, limitFor } from "./plans";
import { categorize, type Host, type Rental } from "./directory";
import type { Provider, ProviderItem } from "@/types";
import { catalogCache } from "./catalog-cache";
import { FieldValue, type Transaction } from "firebase-admin/firestore";

const version = () => getAdminDb().doc("directory/public");
export function markCatalogChanged(tx: Transaction) {
  tx.set(version(), { updatedAt: FieldValue.serverTimestamp() });
}

export const redact = (s: string) =>
  s.replace(/[^\s@<>]+@[^\s@<>]+/g, "[private]");
export function publicHost(p: Provider): Host {
  const area = p.serviceArea;
  return {
    id: p.id,
    slug: p.slug,
    name: redact(p.businessName),
    city: redact(area.city),
    state: redact(area.state),
    zipCodes: (area.zipCodes || []).map(redact),
    coordinates: p.coordinates,
    radius: area.radiusMiles,
    website: publicWebsite(p.website),
    logo: p.logo,
    cover: p.heroImage,
    about: redact(p.description),
    notes: redact(p.deliveryNotes || ""),
    handoff: p.handoff || "ask",
    pickupHours: redact(p.pickupHours || ""),
    deliveryHours: redact(p.deliveryHours || ""),
  };
}
function millis(t: ProviderItem["createdAt"]) {
  return typeof t === "number" ? t : t.toMillis();
}
export function publicItems(provider: Provider, items: ProviderItem[]) {
  if (!provider.published || !active(provider.subscriptionStatus)) return [];
  const host = publicHost(provider);
  return items
    .filter((i) => i.providerId === host.id)
    .sort(
      (a, b) =>
        millis(a.createdAt) - millis(b.createdAt) || a.id.localeCompare(b.id),
    )
    .slice(0, limitFor(provider.plan))
    .map((i): Rental => ({
      id: i.id,
      host,
      name: redact(i.name),
      description: redact(i.description || ""),
      photos: i.photos || [],
      price: i.dailyPrice ?? null,
      category: categorize(i.category, i.name),
      quantity: i.quantity ?? 1,
      soldOut: !!i.soldOut,
      season: i.season || [],
      specs: i.specs || {},
      tags: (i.bundleTags || []).map(redact),
      blockedFrom: i.blockedFrom,
      blockedTo: i.blockedTo,
    }));
}
const homeCatalog = catalogCache(() => loadCatalog());
export async function catalog(slug?: string) {
  if (usePostgres || slug || !hasDatabase) return loadCatalog(slug);
  const { updateTime } = await version().get();
  return homeCatalog(
    updateTime ? updateTime.seconds + "." + updateTime.nanoseconds : "first",
  );
}

export async function loadCatalog(slug?: string, destination = "") {
  let rentals: Rental[] = [],
    hosts: Host[] = [];
  let demo =
    process.env.DEMO_CATALOG === "true" || (!hasDatabase && !usePostgres);
  if (usePostgres) {
    const db = sqlDB();
    const zip = destination.trim().match(/^(\d{5})(?:-\d{4})?$/)?.[1];
    const [city, region] = destination.trim().split(/,\s*/, 2);
    const place = !destination
      ? db``
      : zip
        ? db`and h.zips @> array[${zip}]::text[]`
        : region
          ? db`and lower(h.city)=lower(${city}) and lower(h.region)=lower(${region})`
          : city.length === 2
            ? db`and (lower(h.region)=lower(${city}) or lower(h.city)=lower(${city}))`
            : db`and strpos(lower(h.city||' '||h.region),lower(${destination}))>0`;
    const rows =
      await db`select h.id,h.slug,h.profile - 'contactEmail' - 'contactPhone' as profile,h.published,h.status,h.plan,h.created_at,h.updated_at,
 i.id as item_id,i.item,i.created_at as listed_at from hag.directory h
 left join lateral (select * from hag.items g where g.host_id=h.id order by created_at,id limit case h.plan when 'starter' then 5 when 'plus' then 15 else null end) i on true
 where h.published ${place} ${slug ? db`and h.slug=${slug}` : db``} order by i.created_at,i.id`;
    const loaded = new Map<string, Host>();
    for (const r of rows) {
      const p = profile(r);
      loaded.set(p.id, publicHost(p));
      if (r.item_id)
        rentals.push(
          ...publicItems(p, [
            gear({
              id: r.item_id,
              host_id: r.id,
              item: r.item,
              created_at: r.listed_at,
            }),
          ]),
        );
    }
    hosts = [...loaded.values()];
  } else if (hasDatabase) {
    const db = getAdminDb();
    const published = db.collection("providers").where("published", "==", true);
    const snapshot = await (
      slug ? published.where("slug", "==", slug).limit(1) : published
    ).get();
    const providers = snapshot.docs
      .map((doc) => ({ ...doc.data(), id: doc.id }) as Provider)
      .filter((p) => active(p.subscriptionStatus));
    hosts = providers.map(publicHost);
    const batches = [];
    for (let start = 0; start < hosts.length; start += 30) {
      batches.push(
        db
          .collection("providerItems")
          .where(
            "providerId",
            "in",
            hosts.slice(start, start + 30).map((h) => h.id),
          )
          .get(),
      );
    }
    const items = (await Promise.all(batches)).flatMap((batch) =>
      batch.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as ProviderItem),
    );
    const byHost = providers.map((p) => publicItems(p, items));
    // Rotate through hosts so a large inventory doesn't dominate the first page.
    for (let i = 0; byHost.some((group) => i < group.length); i++)
      for (const group of byHost) if (group[i]) rentals.push(group[i]);
  }
  if (!slug && !destination && !rentals.length) demo = true;
  if (demo || (slug && !hosts.length)) {
    const { samples } = await import("./samples");
    const rows = samples.filter((item) => !slug || item.host.slug === slug);
    if (rows.length) demo = true;
    rentals = rentals.concat(rows);
    hosts = hosts.concat([
      ...new Map(rows.map((i) => [i.host.id, i.host])).values(),
    ]);
  }
  return { hosts, rentals, demo };
}
