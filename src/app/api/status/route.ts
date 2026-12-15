import { getAdminDb, hasDatabase } from "@/lib/firebase-admin";
export async function GET() {
  let directory = "unconfigured";
  if (hasDatabase) {
    try {
      await getAdminDb().collection("providers").limit(1).get();
      directory = "ready";
    } catch (e) {
      console.error(
        "Database check failed",
        e instanceof Error ? e.name : "unknown",
      );
      directory = "unavailable";
    }
  }
  const billing = !!(
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_PRICE_STARTER &&
    process.env.STRIPE_PRICE_PLUS &&
    process.env.STRIPE_PRICE_UNLIMITED &&
    process.env.STRIPE_WEBHOOK_SECRET
  );
  return Response.json(
    { directory, billing: billing ? "configured" : "pending" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
