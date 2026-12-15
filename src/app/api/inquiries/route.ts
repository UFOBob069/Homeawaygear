import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { id, route, RequestError } from "@/lib/api";
import { publicItems } from "@/lib/catalog";
import type { Provider, ProviderItem } from "@/types";
const schema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  message: z.string().trim().min(1).max(2000),
  destination: z.string().trim().max(180),
  dates: z.string().max(64),
  providerId: id,
  itemId: id,
});
export const POST = route(async (req) => {
  const data = schema.parse(await req.json()),
    db = getAdminDb();
  const provider = await db.collection("providers").doc(data.providerId).get();
  if (!provider.exists || !provider.get("published"))
    throw new RequestError("Host not available.", 404);
  const items = await db
    .collection("providerItems")
    .where("providerId", "==", provider.id)
    .get();
  const listing = publicItems(
    { ...provider.data(), id: provider.id } as Provider,
    items.docs.map((i) => ({ ...i.data(), id: i.id }) as ProviderItem),
  ).find((i) => i.id === data.itemId);
  if (!listing) throw new RequestError("Gear not found.", 404);
  await db
    .collection("leads")
    .add({
      providerId: provider.id,
      customerName: data.name,
      customerEmail: data.email,
      message: listing.name + " — " + data.message,
      destination: data.destination,
      dates: data.dates,
      requestedCategories: [listing.category],
      status: "new",
      createdAt: FieldValue.serverTimestamp(),
    });
  return { sent: true };
});
