import { sqlDB, usePostgres } from "@/lib/pg";
import { getAdminDb, hasDatabase } from "@/lib/firebase-admin";
export async function GET() {
  let directory = "unconfigured";
  if (usePostgres) {
    try {
      await sqlDB()`select id from hag.hosts limit 1`;
      directory = "ready";
    } catch {
      directory = "unavailable";
    }
  } else if (hasDatabase) {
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
    {
      directory,
      backend: usePostgres ? "supabase" : "firebase",
      billing: billing ? "configured" : "pending",
      inquiryEmail:
        process.env.RESEND_API_KEY && process.env.INQUIRY_FROM
          ? "configured"
          : "inbox-only",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
