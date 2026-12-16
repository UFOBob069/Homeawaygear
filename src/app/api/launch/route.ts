import { z } from "zod";
import { identity, RequestError, route } from "@/lib/api";
import {
  requireLaunch,
  confirmAddress,
  requestCode,
  checkPublication,
  redeem,
} from "@/lib/launch";
import { findHost, sqlDB } from "@/lib/pg";
import { queueNow } from "@/lib/mail";
import { version } from "@/lib/policies";
const tag = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,64}$/)
  .optional();
export const POST = route(async (req) => {
  const user = await identity(req),
    uid = user.uid;
  requireLaunch();
  const body = z
    .object({
      action: z.enum([
        "join",
        "consent",
        "send",
        "confirm",
        "redeem",
        "updates",
      ]),
      updates: z.boolean().optional(),
      code: z.string().max(80).optional(),
      version: z.literal(version).optional(),
      source: tag,
      campaign: tag,
      medium: tag,
    })
    .parse(await req.json());
  const email = user.email?.toLowerCase();
  if (!email)
    throw new RequestError("Please use a login with an email address.");
  const db = sqlDB();
  if (body.action === "join" || body.action === "consent") {
    if (!body.version)
      throw new RequestError("Review and accept the host terms first.");
    const created =
      await db`insert into hag.members(id,email,version,agreed_at,source,campaign,medium,verified,updates) values(${uid},${email},${version},now(),${body.source || null},${body.campaign || null},${body.medium || null},${user.email_verified ? email : null},${!!body.updates}) on conflict(id) do nothing returning id`;
    if (!created.length && body.action === "consent")
      await db`update hag.members set version=${version},agreed_at=now(),email=${email},updates=${!!body.updates} where id=${uid}`;
    return { created: !!created.length };
  }
  const provider = await findHost(uid);
  if (!provider) throw new RequestError("Finish setting up your storefront.");
  if (body.action === "updates") {
    await db`update hag.members set updates=${!!body.updates} where id=${uid}`;
    return { saved: true };
  }
  if (body.action === "send") {
    if (user.email_verified && email === provider.contactEmail.toLowerCase()) {
      await db`update hag.members set verified=${email} where id=${uid}`;
      await queueNow("welcome", uid);
      return { confirmed: true };
    }
    await requestCode(uid, provider.contactEmail);
    return { sent: true };
  }
  if (body.action === "confirm") {
    await confirmAddress(
      uid,
      provider.contactEmail,
      z
        .string()
        .regex(/^\d{6}$/)
        .parse(body.code),
    );
    await queueNow("welcome", uid);
    return { confirmed: true };
  }
  checkPublication(provider);
  const result = await redeem(
    uid,
    z
      .string()
      .regex(/^[a-f0-9]{36}$/)
      .parse(body.code),
  );
  await queueNow("published", uid);
  return result;
});
