import { z } from "zod";
import { stopFollowUps } from "@/lib/follow-ups";
import { admin, quota } from "@/lib/launch";
import { id, RequestError, route } from "@/lib/api";
import { key, sqlDB } from "@/lib/pg";
import { pipeline, draft, dispatch, previewResend } from "@/lib/outreach";

const line = z
  .string()
  .trim()
  .max(120)
  .regex(/^[^\r\n]*$/);
const fields = {
  business: line.min(1),
  email: z.email().max(254).toLowerCase(),
  contact: line,
  city: line,
};
const confirmation = {
  contact: id,
  id,
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  confirmed: z.literal(true),
};
const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    ...fields,
    id: id.optional(),
    notes: z.string().trim().max(2000),
    permission: z.string().trim().min(4).max(300).optional(),
    followUp: z.iso.date().nullable(),
  }),
  z.object({
    action: z.literal("import"),
    contacts: z.array(z.object(fields)).min(1).max(250),
  }),
  z.object({ action: z.literal("suppress"), id }),
  z.object({
    action: z.literal("draft"),
    contact: id,
    subject: z
      .string()
      .trim()
      .min(1)
      .max(280)
      .regex(/^[^\r\n]+$/),
    intro: z.string().trim().min(1).max(1500),
    followUps: z.boolean().default(true),
  }),
  z.object({ action: z.literal("preview-resend"), contact: id, id }),
  z.object({ action: z.literal("send"), ...confirmation }),
  z.object({ action: z.literal("resend"), ...confirmation }),
]);
export const GET = route(async (req) => {
  await admin(req);
  return pipeline();
});
export const POST = route(async (req) => {
  const actor = await admin(req),
    db = sqlDB(),
    data = input.parse(await req.json());
  if (data.action === "draft")
    return draft(actor, data.contact, data.subject, data.intro, data.followUps);
  if (data.action === "preview-resend")
    return previewResend(data.contact, data.id);
  if (data.action === "send" || data.action === "resend") {
    await quota("recruit-send-" + actor, 90, 60);
    return dispatch(
      actor,
      data.contact,
      data.id,
      data.fingerprint,
      data.action === "resend",
    );
  }
  if (data.action === "import") {
    const inserted =
      await db`insert into hag.prospects(id,email,business,contact,city,actor)
    select j.id,j.email,j.business,j.contact,j.city,${actor} from jsonb_to_recordset(${db.json(data.contacts.map((p) => ({ ...p, id: key() })))}::jsonb) as j(id text,email text,business text,contact text,city text)
    on conflict(email) do nothing returning id`;
    return { added: inserted.length };
  }
  if (data.action === "suppress") {
    await db`update hag.prospects set unsubscribed_at=coalesce(unsubscribed_at,now()),follow_up=null,updated_at=now(),actor=${actor} where id=${data.id}`;
    await stopFollowUps(db, { contact: data.id });
    return { saved: true };
  }
  const permission = data.permission || null;
  const [p] = data.id
    ? await db`update hag.prospects set business=${data.business},contact=${data.contact},city=${data.city},notes=${data.notes},follow_up=${data.followUp},permission=coalesce(permission,${permission}),consent_at=case when ${permission}::text is null then consent_at else coalesce(consent_at,now()) end,updated_at=now(),actor=${actor}
 where id=${data.id} and email=${data.email} and unsubscribed_at is null returning id`
    : await db`insert into hag.prospects(id,email,business,contact,city,notes,permission,consent_at,follow_up,actor) values(${key()},${data.email},${data.business},${data.contact},${data.city},${data.notes},${permission},case when ${permission}::text is null then null else now() end,${data.followUp},${actor}) on conflict(email) do nothing returning id`;
  if (!p)
    throw new RequestError(
      "That email already exists or cannot be edited. Search your contact list.",
      409,
    );
  return { id: p.id };
});
