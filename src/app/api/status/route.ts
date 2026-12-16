import { sqlDB, usePostgres } from "@/lib/pg";
import { getAdminDb, hasDatabase } from "@/lib/firebase-admin";
import { checkedPrice } from "@/lib/stripe";
import { planIds, type Cadence } from "@/lib/plans";
import { unstable_cache } from "next/cache";
import { checkoutReady } from "@/lib/billing-config.mjs";
// Validate the actual catalog on deployment. Cache only the outcome, never Stripe objects.
const catalogStatus = unstable_cache(
  async (cadence: Cadence) => {
    try {
      await Promise.all(planIds.map((plan) => checkedPrice(plan, cadence)));
      return "verified";
    } catch {
      return "unavailable";
    }
  },
  ["host-prices", process.env.VERCEL_DEPLOYMENT_ID || "local"],
  { revalidate: 900 },
);
async function billingStatus(cadence: Cadence) {
  if (!checkoutReady(process.env, cadence === "year")) return "pending";
  if (process.env.VERCEL_ENV !== "production") return "configured";
  return (await catalogStatus(cadence)) === "verified"
    ? "configured"
    : "unavailable";
}
export async function GET() {
  let directory = "unconfigured",
    recruitment = "pending";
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
  if (
    usePostgres &&
    process.env.HAG_INVITE_SECRET &&
    process.env.HAG_RECRUITING_ADDRESS &&
    process.env.RESEND_API_KEY &&
    process.env.INQUIRY_FROM
  ) {
    try {
      const [r] =
        await sqlDB()`select bool_and(has_table_privilege(current_user,tab,'SELECT') and has_table_privilege(current_user,tab,'INSERT') and has_table_privilege(current_user,tab,'UPDATE') and row_security_active(tab::regclass)) as ready from (values('hag.prospects'),('hag.outreach')) as t(tab)`;
      recruitment = r?.ready ? "configured" : "unavailable";
    } catch {
      recruitment = "unavailable";
    }
  }
  const [billing, annualBilling] = await Promise.all([
    billingStatus("month"),
    billingStatus("year"),
  ]);
  return Response.json(
    {
      directory,
      backend: usePostgres ? "supabase" : "firebase",
      annualBilling,
      recruitment,
      billing,
      inquiryEmail:
        process.env.RESEND_API_KEY && process.env.INQUIRY_FROM
          ? "configured"
          : "inbox-only",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
