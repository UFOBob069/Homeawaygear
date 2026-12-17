import { z } from "zod";
import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { id, route, RequestError } from "@/lib/api";
import { publicItems } from "@/lib/catalog";
import {
  sqlDB,
  usePostgres,
  inventory,
  findHost,
  key,
  countAction,
} from "@/lib/pg";
import { queueNow } from "@/lib/mail";
import { notifyHost } from "@/lib/inquiry-email";
import type { Provider, ProviderItem } from "@/types";
const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[^\r\n]+$/),
  email: z.email().max(254),
  message: z.string().trim().min(1).max(2000),
  destination: z.string().trim().max(180),
  dates: z.string().max(64),
  providerId: id,
  itemId: id.optional(),
  company_site: z.literal("").optional(),
});
async function limit(source: string, max: number) {
  const hash = createHash("sha256").update(source).digest("hex");
  const period = 3600000,
    bucket = Math.floor(Date.now() / period);
  const count = usePostgres
    ? await countAction(hash, period)
    : await getAdminDb().runTransaction(async (tx) => {
        const ref = getAdminDb().collection("inquiryQuota").doc(hash),
          row = await tx.get(ref);
        const n = row.get("bucket") === bucket ? row.get("n") + 1 : 1;
        tx.set(ref, { bucket, n });
        return n;
      });
  if (count > max)
    throw new RequestError("Too many inquiries. Please try again later.", 429);
}
export const POST = route(async (req) => {
  const data = schema.parse(await req.json());
  const source =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  await limit("source-" + source, 40);
  const host = usePostgres
    ? await findHost(data.providerId)
    : await getAdminDb()
        .collection("providers")
        .doc(data.providerId)
        .get()
        .then((r) =>
          r.exists ? ({ ...r.data(), id: r.id } as Provider) : null,
        );
  if (!host?.published) throw new RequestError("Supplier not available.", 404);
  const items = usePostgres
    ? await inventory(host.id)
    : (
        await getAdminDb()
          .collection("providerItems")
          .where("providerId", "==", host.id)
          .get()
      ).docs.map((d) => ({ ...d.data(), id: d.id }) as ProviderItem);
  const item = publicItems(host, items).find((i) => i.id === data.itemId);
  if (data.itemId && !item) throw new RequestError("Gear not found.", 404);
  await limit("recipient-" + host.id + "-" + data.email.toLowerCase(), 5);
  const inquiry = {
    providerId: host.id,
    customerName: data.name,
    customerEmail: data.email,
    message: (item?.name || "Storefront inquiry") + " — " + data.message,
    destination: data.destination,
    dates: data.dates,
    requestedCategories: item ? [item.category] : [],
    status: "new",
  };
  const ref = key();
  if (usePostgres) {
    const db = sqlDB();
    await db`insert into hag.inquiries(id,host_id,details) values(${ref},${host.id},${db.json(inquiry)})`;
  } else
    await getAdminDb()
      .collection("leads")
      .doc(ref)
      .create({ ...inquiry, createdAt: FieldValue.serverTimestamp() });
  if (usePostgres)
    await queueNow("inquiry", host.id, ref).catch(() =>
      console.warn("Inquiry notification deferred"),
    );
  else await notifyHost(ref, host.contactEmail, inquiry);
  return {
    sent: true,
    first:
      usePostgres &&
      (
        await sqlDB()`select id from hag.inquiries where host_id=${host.id} order by created_at,id limit 1`
      )[0]?.id === ref,
  };
});
