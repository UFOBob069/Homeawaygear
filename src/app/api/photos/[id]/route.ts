import { getAdminDb } from "@/lib/firebase-admin";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9]{20}$/.test(id)) return new Response(null, { status: 404 });
  const doc = await getAdminDb().collection("photos").doc(id).get();
  if (!doc.exists) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(doc.get("bytes")), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=604800, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
