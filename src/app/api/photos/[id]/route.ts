import { usePostgres, sqlDB } from "@/lib/pg";
import { getAdminDb } from "@/lib/firebase-admin";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9]{20}$/.test(id)) return new Response(null, { status: 404 });
  const content = usePostgres
    ? (await sqlDB()`select content from hag.photos where id=${id}`)[0]?.content
    : (await getAdminDb().collection("photos").doc(id).get()).get("bytes");
  if (!content) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=604800, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
