import postgres from "postgres";
import { supabaseCA } from "./supabase-ca";
import type { Provider, ProviderItem, Lead } from "@/types";
import { randomBytes } from "node:crypto";
import { limitFor } from "./plans";

export const usePostgres = Boolean(process.env.HAG_DATABASE_URL);
let pool: ReturnType<typeof postgres>;
export function sqlDB() {
  if (!process.env.HAG_DATABASE_URL)
    throw new Error("Directory database isn't configured");
  const url = new URL(process.env.HAG_DATABASE_URL);
  const local = ["127.0.0.1", "localhost"].includes(url.hostname);
  if (
    !local &&
    !url.hostname.endsWith(".supabase.com") &&
    !url.hostname.endsWith(".supabase.co")
  )
    throw new Error("Invalid Supabase hostname");
  return (pool ??= postgres(url.href, {
    ssl: local ? false : { rejectUnauthorized: true, ca: supabaseCA },
    prepare: false,
    max: 3,
    idle_timeout: 12,
    connect_timeout: 10,
    connection: { application_name: "homeawaygear" },
  }));
}
export const key = () => randomBytes(10).toString("hex");
type Row = Record<string, unknown>;

// Build the text array on the server. On a cold connection postgres.js has not
// learned the array type OIDs when it first constructs a query parameter.
export function zipArray(zipCodes: string[]) {
  const db = sqlDB();
  const values = zipCodes.map((zip) =>
    zip.trim().replace(/^(\d{5})-\d{4}$/, "$1"),
  );
  return db`array(select jsonb_array_elements_text(${db.json(values)}::jsonb))`;
}

function dates(r: Row) {
  return {
    createdAt: new Date(r.created_at as string).getTime(),
    updatedAt: new Date((r.updated_at || r.created_at) as string).getTime(),
  };
}
export function profile(r: Row) {
  return {
    ...(r.profile as object),
    id: r.id,
    uid: r.id,
    slug: r.slug,
    subscriptionStatus: r.status,
    plan: r.plan,
    published: r.published,
    verified: r.verified,
    paused: r.paused,
    trialEnd: r.trial_end,
    paid: r.paid && r.status === "active",
    updates: r.updates,
    agreement: r.version,
    stripeCustomerId: r.customer,
    stripeSubscriptionId: r.subscription,
    onboardingComplete: true,
    ...dates(r),
  } as unknown as Provider;
}
export function gear(r: Row) {
  return {
    ...(r.item as object),
    id: r.id,
    providerId: r.host_id,
    ...dates(r),
  } as unknown as ProviderItem;
}
export async function findHost(uid: string) {
  const db = sqlDB();
  const [r] = await db`select * from hag.directory where id=${uid}`;
  return r ? profile(r) : null;
}
export async function inventory(uid: string) {
  const db = sqlDB();
  return (
    await db`select * from hag.items where host_id=${uid} order by created_at,id`
  ).map(gear);
}
export async function dashboard(uid: string) {
  const db = sqlDB();
  const host = await findHost(uid);
  if (!host) return { provider: null, items: [], leads: [] };
  const [items, rows] = await Promise.all([
    inventory(uid),
    db`select * from hag.inquiries where host_id=${uid} order by created_at desc`,
  ]);
  const leads = rows.map((r) => ({
    ...r.details,
    id: r.id,
    status: r.status,
    providerId: uid,
    ...dates(r),
  })) as unknown as Lead[];
  return { provider: host, items, leads };
}
export async function countAction(id: string, period: number) {
  const bucket = Math.floor(Date.now() / period),
    db = sqlDB();
  const [row] =
    await db`insert into hag.counters(id,bucket,n) values (${id},${bucket},1) on conflict (id) do update set bucket=excluded.bucket,n=case when counters.bucket=excluded.bucket then counters.n+1 else 1 end returning n`;
  return Number(row.n);
}
export async function putItem(
  uid: string,
  input: { id?: string; remove?: boolean; soldOut?: boolean; item?: object },
) {
  const db = sqlDB();
  return db.begin(async (tx) => {
    await tx`select id from hag.hosts where id=${uid} for update`;
    const [h] = await tx`select plan from hag.directory where id=${uid}`;
    if (!h) return { error: "Supplier not found." };
    const id = input.id || key();
    if (input.remove && input.id) {
      const removed =
        await tx`delete from hag.items where id=${id} and host_id=${uid} returning id`;
      return removed.length
        ? { removed: true }
        : { error: "Listing not found." };
    }
    if (input.id && typeof input.soldOut === "boolean") {
      const changed =
        await tx`update hag.items set item=item||jsonb_build_object('soldOut',${input.soldOut}::boolean),updated_at=now() where id=${id} and host_id=${uid} returning id`;
      return changed.length ? { id } : { error: "Listing not found." };
    }
    if (!input.item) return { error: "Missing gear details." };
    const item = db.json(JSON.parse(JSON.stringify(input.item)));
    if (input.id) {
      const saved =
        await tx`update hag.items set item=${item}::jsonb,updated_at=now() where id=${id} and host_id=${uid} returning id`;
      if (!saved.length) return { error: "Listing not found." };
    } else {
      const [row] =
        await tx`select count(*)::int as count from hag.items where host_id=${uid}`;
      if (row.count >= limitFor(h.plan))
        return {
          error:
            "You’ve reached your plan limit. Change plans to add more gear types.",
        };
      await tx`insert into hag.items(id,host_id,item) values(${id},${uid},${item}::jsonb)`;
    }
    return { id };
  });
}
