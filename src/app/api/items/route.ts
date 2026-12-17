import { usePostgres, putItem } from "@/lib/pg";
import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { id, providerFor, route, RequestError } from "@/lib/api";
import { getAdminDb } from "@/lib/firebase-admin";

import { limitFor } from "@/lib/plans";
import { markCatalogChanged } from "@/lib/catalog";

import { itemSchema as schema } from "@/lib/item-schema";
export const POST = route(async (req) => {
  const { ref, provider } = await providerFor(req);
  const input = z
    .object({
      id: id.optional(),
      remove: z.boolean().optional(),
      soldOut: z.boolean().optional(),
      item: schema.optional(),
    })
    .refine(
      (i) => i.soldOut === undefined || (!!i.id && !i.remove && !i.item),
      "Choose an existing listing.",
    )
    .parse(await req.json());
  if (usePostgres || !ref) {
    const result = await putItem(provider.uid, input);
    if ("error" in result)
      throw new RequestError(result.error || "Unable to save.", 409);
    return result;
  }
  const db = getAdminDb(),
    items = db.collection("providerItems");
  const target = input.id ? items.doc(input.id) : items.doc();
  return db.runTransaction(async (tx) => {
    const host = await tx.get(ref);
    if (host.get("uid") !== provider.uid)
      throw new RequestError("Unknown supplier.", 403);
    const now = FieldValue.serverTimestamp();
    if (input.id) {
      const snap = await tx.get(target);
      if (!snap.exists || snap.get("providerId") !== provider.id)
        throw new RequestError("Listing not found.", 404);
      if (typeof input.soldOut === "boolean") {
        tx.update(target, { soldOut: input.soldOut, updatedAt: now });
        if (host.get("published")) markCatalogChanged(tx);
        return { id: target.id };
      }
      if (input.remove) {
        tx.delete(target);
        if (host.get("published")) markCatalogChanged(tx);
        return { removed: true };
      }
    } else {
      const limit = limitFor(host.get("plan"));
      if (Number.isFinite(limit)) {
        const existing = await tx.get(
          items.where("providerId", "==", provider.id).limit(limit),
        );
        if (existing.size >= limit)
          throw new RequestError(
            "You’ve reached your plan limit. Change plans in Billing to list more gear types.",
            409,
          );
      }
      // Serialize concurrent creates by updating the same host document.
      tx.update(ref, { updatedAt: now });
    }
    if (!input.item) throw new RequestError("Missing gear details.");
    const data = { ...input.item, providerId: provider.id, updatedAt: now };
    if (input.id) tx.update(target, data);
    else tx.create(target, { ...data, createdAt: now });
    if (host.get("published")) markCatalogChanged(tx);
    return { id: target.id };
  });
});
