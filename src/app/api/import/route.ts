import { providerFor, RequestError, route } from "@/lib/api";
import { requireLaunch, quota } from "@/lib/launch";
import { itemSchema } from "@/lib/item-schema";
import { sqlDB, key } from "@/lib/pg";
import { limitFor } from "@/lib/plans";
import { z } from "zod";
export const POST = route(async (req) => {
  requireLaunch();
  const { provider } = await providerFor(req);
  await quota("bulk-" + provider.id, 10);
  const items = z
    .array(itemSchema)
    .min(1)
    .max(100)
    .parse(await req.json());
  const db = sqlDB();
  await db.begin(async (tx) => {
    await tx`select id from hag.hosts where id=${provider.id} for update`;
    const [h] =
      await tx`select plan from hag.directory where id=${provider.id}`;
    const existing =
      await tx`select lower(item->>'name') as name from hag.items where host_id=${provider.id}`;
    if (existing.length + items.length > limitFor(h.plan))
      throw new RequestError(
        "Too many items for this plan. Reduce the file or change your plan first.",
      );
    const names = new Set(existing.map((i) => i.name));
    for (const item of items) {
      const name = item.name.toLowerCase();
      if (names.has(name))
        throw new RequestError(
          "Duplicate gear name in this file or your inventory. No changes were made.",
        );
      names.add(name);
    }
    await tx`insert into hag.items(id,host_id,item) select row->>'id',${provider.id},row->'item' from jsonb_array_elements(${db.json(items.map((item) => ({ id: key(), item })))}::jsonb) as row`;
  });
  return { added: items.length };
});
