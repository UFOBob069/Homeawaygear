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

export function publicHost(p: Provider): Host {
  const area = p.serviceArea;
  return {
    id: p.id,
    slug: p.slug,
    name: p.businessName,
    city: area.city,
    state: area.state,
    zipCodes: area.zipCodes || [],
    coordinates: p.coordinates,
    radius: area.radiusMiles,
    logo: p.logo,
    cover: p.heroImage,
    email: p.contactEmail,
    phone: p.contactPhone,
    about: p.description,
    notes: p.deliveryNotes,
    handoff: p.handoff || "ask",
    pickupHours: p.pickupHours,
    deliveryHours: p.deliveryHours,
  };
}
export function publicItems(provider: Provider, items: ProviderItem[]) {
  if (!provider.published || !active(provider.subscriptionStatus)) return [];
  const host = publicHost(provider);
  return items
    .filter((i) => i.providerId === host.id)
    .sort(
      (a, b) =>
        a.createdAt.toMillis() - b.createdAt.toMillis() ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limitFor(provider.plan))
    .map((i): Rental => ({
      id: i.id,
      host,
      name: i.name,
      description: i.description || "",
      photos: i.photos || [],
      price: i.dailyPrice ?? null,
      category: categorize(i.category, i.name),
      quantity: i.quantity ?? 1,
      tags: i.bundleTags || [],
      blockedFrom: i.blockedFrom,
      blockedTo: i.blockedTo,
    }));
}
const homeCatalog = catalogCache(() => loadCatalog());
export async function catalog(slug?: string) {
  if (slug || !hasDatabase) return loadCatalog(slug);
  const { updateTime } = await version().get();
  return homeCatalog(
    updateTime ? updateTime.seconds + "." + updateTime.nanoseconds : "first",
  );
}

async function loadCatalog(slug?: string) {
  let rentals: Rental[] = [],
    hosts: Host[] = [];
  let demo = process.env.DEMO_CATALOG === "true" || !hasDatabase;
  if (hasDatabase) {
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
  if (!slug && !rentals.length) demo = true;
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
