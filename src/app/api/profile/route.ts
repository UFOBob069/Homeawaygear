import { usePostgres, sqlDB, key } from "@/lib/pg";
import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { imageUrl, owner, route } from "@/lib/api";
import { getAdminDb } from "@/lib/firebase-admin";
import { slugify } from "@/lib/utils";
import { CATEGORIES } from "@/types";
import { markCatalogChanged } from "@/lib/catalog";

const schema = z
  .object({
    businessName: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[^@]+$/, "Use a public name without an email address."),
    description: z.string().trim().min(1).max(2000),
    contactEmail: z.email(),
    contactPhone: z
      .string()
      .trim()
      .max(40)
      .regex(/^[0-9()+ .-]*$/),
    handoff: z.enum(["both", "delivery", "pickup"]),
    pickupHours: z.string().trim().max(180),
    deliveryHours: z.string().trim().max(180),
    deliveryNotes: z.string().max(1000),
    serviceArea: z.object({
      city: z.string().trim().min(1).max(80),
      state: z.string().trim().min(1).max(60),
      zipCodes: z.array(z.string().max(15)).max(100),
      radiusMiles: z.number().min(0).max(500),
    }),
    coordinates: z
      .object({
        lat: z.number().min(-85).max(85),
        lng: z.number().min(-180).max(180),
      })
      .optional(),
    categories: z.array(z.enum(CATEGORIES)).max(CATEGORIES.length),
    logo: imageUrl,
    heroImage: imageUrl,
    pricingStyle: z.enum(["daily", "weekly", "custom"]),
  })
  .refine(
    (p) =>
      (p.handoff === "pickup" || p.deliveryHours) &&
      (p.handoff === "delivery" || p.pickupHours),
    "Enter hours or specify by appointment.",
  );
export const POST = route(async (req) => {
  const uid = await owner(req),
    input = schema.parse(await req.json());
  if (usePostgres) {
    const db = sqlDB(),
      a = input.serviceArea;
    const slug =
      (slugify(input.businessName) || "host") + "-" + key().slice(-8);
    const [r] =
      await db`insert into hag.hosts(id,slug,profile,city,region,zips) values(${uid},${slug},${db.json(input)},${a.city},${a.state},${db.array(a.zipCodes.map((zip) => zip.trim().replace(/^(\d{5})-\d{4}$/, "$1")))}) on conflict(id) do update set profile=excluded.profile,city=excluded.city,region=excluded.region,zips=excluded.zips,updated_at=now() returning slug`;
    return { created: r.slug === slug };
  }
  const db = getAdminDb(),
    providers = db.collection("providers");
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(providers.where("uid", "==", uid).limit(1));
    const now = FieldValue.serverTimestamp();
    if (snap.empty) {
      const doc = providers.doc(uid);
      tx.create(doc, {
        ...input,
        uid,
        slug:
          (slugify(input.businessName) || "host") +
          "-" +
          providers.doc().id.slice(-8),
        published: false,
        subscriptionStatus: null,
        onboardingComplete: true,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      tx.update(snap.docs[0].ref, { ...input, updatedAt: now });
      if (snap.docs[0].get("published")) markCatalogChanged(tx);
    }
    return { created: snap.empty };
  });
});
