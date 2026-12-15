import { usePostgres, key, sqlDB, countAction } from "@/lib/pg";
import sharp from "sharp";
import { route, owner, RequestError } from "@/lib/api";
import { getAdminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

export const POST = route(async (req) => {
  const uid = await owner(req);
  const data = Buffer.from(await req.arrayBuffer());
  if (!data.length || data.length > 4 * 1024 * 1024)
    throw new RequestError("Choose a photo smaller than 4 MB.");
  const bytes = await sharp(data, { limitInputPixels: 36000000 })
    .rotate()
    .resize({
      width: 1280,
      height: 1280,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer()
    .catch(() => null);
  if (!bytes || bytes.length > 850000)
    throw new RequestError(
      "Choose a smaller photo in JPG, WebP or PNG format.",
    );
  if (usePostgres) {
    if ((await countAction("photo-" + uid, 86400000)) > 50)
      throw new RequestError("Upload limit reached. Try again tomorrow.", 429);
    const db = sqlDB(),
      id = key();
    await db`insert into hag.photos(id,owner_id,content) values(${id},${uid},${bytes})`;
    return { url: "/api/photos/" + id };
  }
  const db = getAdminDb();
  const ref = db.collection("photos").doc();
  const quota = db.collection("uploadCounts").doc(uid);
  await db.runTransaction(async (tx) => {
    const doc = await tx.get(quota),
      today = new Date().toISOString().slice(0, 10);
    const count = doc.get("day") === today ? doc.get("count") : 0;
    if (count >= 50)
      throw new RequestError(
        "Daily upload limit reached. Try again tomorrow.",
        429,
      );
    tx.set(quota, { day: today, count: count + 1 });
    tx.create(ref, { uid, bytes, createdAt: FieldValue.serverTimestamp() });
  });
  return { url: "/api/photos/" + ref.id };
});
