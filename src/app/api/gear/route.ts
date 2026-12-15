import { loadCatalog } from "@/lib/catalog";
import { usePostgres } from "@/lib/pg";
export async function GET(req: Request) {
  const where = new URL(req.url).searchParams.get("where")?.trim();
  if (!where || where.length > 150 || !usePostgres)
    return Response.json([], { status: 400 });
  const { rentals } = await loadCatalog(undefined, where);
  return Response.json(rentals, { headers: { "Cache-Control": "no-store" } });
}
