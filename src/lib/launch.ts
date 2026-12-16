import { createHash, randomBytes, randomInt } from "node:crypto";
import { RequestError, identity } from "./api";
import { countAction, sqlDB, usePostgres } from "./pg";
import { limitFor, type Plan } from "./plans";
import type { Provider } from "@/types";
import { version } from "./policies";
import { sendMail } from "./mail";
import { getStripe } from "./stripe";

export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function requireLaunch() {
  if (!usePostgres)
    throw new RequestError("This feature needs the live host directory.", 503);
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
      "Accept the current host terms before publishing.",
      409,
    );
}
export async function issueInvite(actor: string, email: string, plan: Plan) {
  const code = randomBytes(18).toString("hex"),
    db = sqlDB(),
    address = email.trim().toLowerCase();
  await db.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(69120101)`;
    const [slots] =
      await tx`select count(*)::int n from hag.invites where redeemed is not null or (not canceled and expires>now())`;
    if (slots.n >= 100)
      throw new RequestError("All 100 founding places have been allocated.");
    if (
      (
        await tx`select 1 from hag.invites where email=${address} and (redeemed is not null or (not canceled and expires>now()))`
      ).length
    )
      throw new RequestError(
        "This address already has an active or redeemed invitation.",
      );
    await tx`insert into hag.invites(code_hash,email,plan,expires) values(${digest(code)},${address},${plan},now()+interval '30 days')`;
    await tx`insert into hag.moderation values(${randomBytes(12).toString("hex")},${actor},${digest(code)},'invite',now())`;
  });
  return code;
}
async function closeAbandonedCheckout(sessionId: string, uid: string) {
  const sessions = getStripe().checkout.sessions;
  const opts = { timeout: 3500, maxNetworkRetries: 0 };
  const old = await sessions.retrieve(sessionId, {}, opts);
  if (old.client_reference_id !== uid) return false;
  if (old.status === "open")
    return (await sessions.expire(sessionId, {}, opts)).status === "expired";
  return old.status === "expired";
}
export async function redeem(
  id: string,
  code: string,
  closeCheckout = closeAbandonedCheckout,
) {
  const db = sqlDB();
  await quota("redeem-" + id, 12);
  return db.begin(async (tx) => {
    const [host] =
      await tx`select id,subscription from hag.hosts where id=${id} for update`;
    const [m] = await tx`select * from hag.members where id=${id} for update`;
    const [invite] =
      await tx`select * from hag.invites where code_hash=${digest(code)} and not canceled and expires>now() and redeemed is null for update`;
    const [h] = await tx`select verified from hag.directory where id=${id}`;
    if (
      !host ||
      host.subscription ||
      m?.paused ||
      !h?.verified ||
      m?.version !== version ||
      m.trial_end ||
      !invite ||
      invite.email !== m.verified ||
      m.email !== invite.email
    )
      throw new RequestError(
        "Check your invitation and use the invited account and verified email. This offer is for first-time hosts.",
        409,
      );
    const [count] =
      await tx`select count(*)::int n from hag.items where host_id=${id}`;
    if (!count.n || count.n > limitFor(invite.plan))
      throw new RequestError(
        "Add at least one listing and stay within the invited plan limit.",
        409,
      );
    // Both publication paths take the host lock. Don't leave a payable link
    // open when granting a no-card invitation after an abandoned checkout.
    const [checkout] =
      await tx`select expires,session_id from hag.checkout where host_id=${id} for update`;
    if (Number(checkout?.expires) > Date.now())
      throw new RequestError(
        "Checkout is opening. Wait a moment and try again.",
        409,
      );
    if (checkout?.session_id) {
      if (!(await closeCheckout(checkout.session_id, id)))
        throw new RequestError(
          "A payment may have completed. Check Billing or contact support.",
          409,
        );
      await tx`delete from hag.checkout where host_id=${id}`;
    }
    await tx`update hag.invites set redeemed=${id},used_at=now() where code_hash=${digest(code)}`;
    await tx`update hag.members set trial_end=now()+interval '90 days',trial_plan=${invite.plan} where id=${id}`;
    return { activated: true };
  });
}
