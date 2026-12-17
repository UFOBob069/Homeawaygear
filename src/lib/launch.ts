import { createHash, randomBytes, randomInt } from "node:crypto";
import { RequestError, identity } from "./api";
import { countAction, sqlDB, usePostgres } from "./pg";
import { type Plan } from "./plans";
import type { Provider } from "@/types";
import { version } from "./policies";
import { sendMail } from "./mail";

export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function requireLaunch() {
  if (!usePostgres)
    throw new RequestError(
      "This feature needs the live supplier directory.",
      503,
    );
}
export async function admin(req: Request) {
  const user = await identity(req);
  const allowed = (process.env.HAG_ADMINS || "")
    .toLowerCase()
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (
    !user.email_verified ||
    !user.email ||
    !allowed.includes(user.email.toLowerCase()) ||
    Date.now() / 1000 - user.auth_time > 43200
  )
    throw new RequestError(
      "Owner access requires an approved, verified account. Sign in again if your session is over 12 hours old.",
      403,
    );
  requireLaunch();
  return user.uid;
}
export async function quota(label: string, n: number, seconds = 3600) {
  if ((await countAction(digest(label), seconds * 1000)) > n)
    throw new RequestError("Please wait before trying again.", 429);
}
export async function publicLimit(req: Request, name: string, n: number) {
  const ip =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  await quota(name + ip, n);
}
export async function requestCode(id: string, email: string) {
  const address = email.trim().toLowerCase(),
    db = sqlDB();
  await quota("send-" + id, 5);
  await quota("send-to-" + address, 5);
  const code = String(randomInt(100000, 1000000));
  const hash = digest(id + "|" + address + "|" + code);
  await db`update hag.members set challenge=${hash},challenge_address=${address},challenge_until=now()+interval '15 minutes' where id=${id}`;
  const ok = await sendMail(
    "verify-" + hash,
    address,
    "Confirm your HomeAwayGear email",
    "Your code is " +
      code +
      ". Enter it in Billing within 15 minutes to confirm the address for traveler inquiries. If you didn’t ask for a code, you can ignore this email.",
  );
  if (!ok)
    throw new RequestError(
      "We couldn’t send your code. Try again or contact support.",
      503,
    );
}
export async function confirmAddress(id: string, email: string, code: string) {
  const address = email.trim().toLowerCase(),
    db = sqlDB();
  await quota("verify-" + id, 10, 900);
  const rows =
    await db`update hag.members m set verified=${address},challenge=null, challenge_address=null,challenge_until=null from hag.hosts h
 where h.id=m.id and m.id=${id} and lower(h.profile->>'contactEmail')=${address} and m.challenge_address=${address} and m.challenge_until>now() and m.challenge=${digest(id + "|" + address + "|" + code)} returning m.id`;
  if (!rows.length)
    throw new RequestError(
      "That code is invalid or expired. Request a new code.",
    );
}
export function checkPublication(provider: Provider) {
  if (provider.paused)
    throw new RequestError(
      "This storefront is under review. Contact support.",
      403,
    );
  if (!provider.verified)
    throw new RequestError("Confirm your inquiry email first.", 409);
  if (provider.agreement !== version)
    throw new RequestError(
      "Accept the current supplier terms before publishing.",
      409,
    );
}
export async function issueInvite(
  actor: string,
  email: string,
  plan: Plan = "starter",
) {
  const code = "HAG-" + randomBytes(6).toString("hex").toUpperCase(),
    db = sqlDB(),
    address = email.trim().toLowerCase();
  await db.begin((tx) => insertInvite(tx, actor, address, code, plan));
  return code;
}
export async function insertInvite(
  tx: import("postgres").TransactionSql,
  actor: string,
  address: string,
  code: string,
  plan: Plan = "starter",
) {
  await tx`select pg_advisory_xact_lock(69120101)`;
  // Expired reservations never block a replacement. A completed trial stays single-use.
  await tx`update hag.invites set redeemed=null where email=${address} and used_at is null and expires<now()-interval '1 hour'`;
  if (
    (
      await tx`select 1 from hag.invites where email=${address} and (redeemed is not null or (not canceled and expires>now()))`
    ).length
  )
    throw new RequestError(
      "This email already has a current or used code. You can revoke an unused code before replacing it.",
    );
  if (
    (
      await tx`select 1 from hag.members m join hag.hosts h on h.id=m.id where m.email=${address} and (m.trial_end is not null or h.subscription is not null)`
    ).length
  )
    throw new RequestError("Only first-time subscribers can use this offer.");
  // The legacy schema requires a tier. It is not an eligibility rule.
  // The first confirmed subscription records the actual plan on the code.
  await tx`insert into hag.invites(code_hash,email,plan,expires) values(${digest(code)},${address},${plan},now()+interval '30 days')`;
  await tx`insert into hag.moderation values(${randomBytes(12).toString("hex")},${actor},${digest(code)},'invite',now())`;
}

// Checking a code never changes a storefront. Reserve it only under the
// checkout lock and consume it on a confirmed subscription webhook.
export async function validatePromo(
  uid: string,
  code: string,
  reserve = false,
) {
  requireLaunch();
  await quota("promo-" + uid, 24);
  const hash = digest(code.trim().toUpperCase());
  const db = sqlDB();
  return db.begin(async (tx) => {
    const [invite] = await tx`select i.expires from hag.invites i
      join hag.members m on m.email=i.email and m.verified=i.email
      join hag.directory h on h.id=m.id
      where m.id=${uid} and m.version=${version} and h.verified and not m.paused
      and h.subscription is null and m.trial_end is null and i.code_hash=${hash}
      and not i.canceled and i.expires>now() and i.used_at is null
      and (i.redeemed is null or i.redeemed=m.id) for update of i`;
    if (!invite)
      throw new RequestError(
        "Check the code and use the email it was issued to for both sign-in and inquiries. Only new subscribers with an unexpired code qualify.",
        409,
      );
    if (reserve) {
      await tx`update hag.invites set redeemed=${uid} where code_hash=${hash}`;
    }
    return { expires: invite.expires, hash };
  });
}
