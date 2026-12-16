import { z } from "zod";
import { route } from "@/lib/api";
import { publicLimit, quota, requireLaunch } from "@/lib/launch";
import { key, sqlDB } from "@/lib/pg";
export const POST = route(async (req) => {
  requireLaunch();
  await publicLimit(req, "recruit-request", 10);
  const line = z
    .string()
    .trim()
    .max(120)
    .regex(/^[^\r\n]*$/);
  const data = z
    .object({
      business: line.min(1),
      contact: line,
      city: line,
      email: z.email().max(254).toLowerCase(),
      consent: z.literal("yes"),
      company_site: z.literal(""),
    })
    .parse(await req.json());
  await quota("invite-request-" + data.email, 3);
  // Only an owner can send. An existing suppression or saved record cannot be replaced.
  await sqlDB()`insert into hag.prospects(id,email,business,contact,city,permission,consent_at,actor) values(${key()},${data.email},${data.business},${data.contact},${data.city},'Requested through the supplier invitation form',now(),'request-form')
 on conflict(email) do update set permission=excluded.permission, consent_at=now(),updated_at=now() where prospects.permission is null and prospects.unsubscribed_at is null`;
  return { received: true };
});
