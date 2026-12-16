import { providerFor, route } from "@/lib/api";
import { publicHost, publicItems } from "@/lib/catalog";
import { inventory } from "@/lib/pg";
import { requireLaunch } from "@/lib/launch";
export const GET = route(async (req) => {
  requireLaunch();
  const { provider } = await providerFor(req);
  const host = { ...publicHost(provider), sample: true };
  const rentals = publicItems(
    { ...provider, published: true, subscriptionStatus: "active" },
    await inventory(provider.uid),
  ).map((i) => ({ ...i, host }));
  return { host, rentals };
});
