import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { RequestError } from "./api";
import { sqlDB, key } from "./pg";
import { invitationSender, replyAddress } from "./recruitment";
import { stopFollowUps } from "./follow-ups";
import { submitEmail } from "./resend";

const fields = {
  to: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  subject: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .refine(
      (s) => !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(s),
      "Use a single line for the subject.",
    ),
  body: z
    .string()
    .trim()
    .min(1)
    .max(10000)
    .refine((s) => !s.includes("\0"), "Remove unsupported characters."),
  requestId: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,128}$/)
    .optional(),
};
const ticket = z.strictObject({
  id: z.uuid(),
  issued: z.number().int().positive(),
  signature: z.string().regex(/^[a-f0-9]{64}$/),
});
export const emailInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("preview"), ...fields }),
  z.strictObject({
    action: z.literal("send"),
    ...fields,
    ticket,
    confirmed: z.literal(true),
  }),
]);
type Input = z.infer<typeof emailInput>;
export function emailReady() {
  return !!(
    process.env.HAG_INVITE_SECRET &&
    process.env.RESEND_API_KEY &&
    process.env.HAG_RECRUITING_ADDRESS?.trim()
  );
}

function makeNote(actor: string, input: Input) {
  if (!emailReady())
    throw new RequestError("Email sending is not configured.", 503);
  const { id, issued } =
    input.action === "preview"
      ? { id: randomUUID(), issued: Date.now() }
      : input.ticket;
  const unsubscribe = "https://www.homeawaygear.com/api/unsubscribe/note-" + id;
  const footer =
    "HomeAwayGear · Eagan Digital LLC\n" +
    process.env.HAG_RECRUITING_ADDRESS!.trim() +
    "\nUnsubscribe from these emails\n" +
    unsubscribe;
  const payload = {
    from: invitationSender,
    to: [input.to],
    subject: input.subject,
    reply_to: replyAddress,
    text: input.body + "\n\n" + footer,
    headers: {
      "List-Unsubscribe": "<" + unsubscribe + ">",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
  const signature = createHmac("sha256", process.env.HAG_INVITE_SECRET!)
    .update(
      JSON.stringify(["admin-note", actor, issued, input.requestId, payload]),
    )
    .digest("hex");
  if (
    input.action === "send" &&
    (issued > Date.now() ||
      Date.now() - issued > 30 * 60 * 1000 ||
      !timingSafeEqual(
        Buffer.from(signature, "hex"),
        Buffer.from(input.ticket.signature, "hex"),
      ))
  )
    throw new RequestError(
      "Your preview changed or expired. Edit the message and preview it again.",
      409,
    );
  return { payload, ticket: { id, issued, signature }, footer };
}
export type EmailPreview = ReturnType<typeof makeNote>;

export async function processNote(actor: string, input: Input) {
  const db = sqlDB(),
    note = makeNote(actor, input);
  const id = "note-" + note.ticket.id;
  const result = await db.begin(async (tx) => {
    const [contact] =
      await tx`select permission,consent_at,unsubscribed_at from hag.prospects where email=${input.to} for update`;
    if (contact?.unsubscribed_at)
      throw new RequestError("This address has opted out of email.", 409);
    if (input.requestId) {
      const [request] =
        await tx`select 1 from hag.requests where id=${input.requestId} and lower(email)=${input.to}`;
      if (!request)
        throw new RequestError(
          "The email doesn’t match the request. Open it again from Requests.",
          409,
        );
    } else if (contact && (!contact.permission || !contact.consent_at)) {
      throw new RequestError(
        "This contact has no email permission on file. Record their request in Recruitment first.",
        409,
      );
    }
    if (input.action === "preview") return "preview";

    // The private owner audit log stores the recipient and status, never the subject or body.
    // One reservation per signed preview, including concurrent submissions.
    const [row] =
      await tx`insert into hag.moderation as m(id,actor,target,action)
      values(${id},${actor},${input.to},'note:sending')
      on conflict(id) do update set action='note:sending',created_at=now()
      where m.actor=excluded.actor and m.target=excluded.target and
        (m.action in ('note:failed','note:uncertain') or (m.action='note:sending' and m.created_at<now()-interval '1 minute'))
      returning id`;
    if (row) return "submit";
    const [prior] =
      await tx`select action from hag.moderation where id=${id} and actor=${actor} and target=${input.to}`;
    if (prior?.action === "note:sent") return "sent";
    throw new RequestError(
      "This email is being sent. Check recent activity before retrying.",
      409,
    );
  });
  if (result === "preview") return note;
  if (result === "sent") return { sent: true };
  const { state } = await submitEmail(id, note.payload);
  await db`update hag.moderation set action=${"note:" + state} where id=${id} and action<>'note:sent'`;
  if (state !== "sent")
    throw new RequestError(
      state === "failed"
        ? "Resend rejected the message. Check the recipient and sender settings."
        : "Resend hasn’t confirmed acceptance. Check recent activity or retry this same preview.",
      503,
    );
  return { sent: true };
}

// The random receipt ID lets a recipient opt out without putting an address in the URL.
// Create only a suppression record for someone who wasn’t part of recruitment.
export async function stopNotes(token: string) {
  if (!token.startsWith("note-") || !z.uuid().safeParse(token.slice(5)).success)
    return false;
  const rows =
    await sqlDB()`insert into hag.prospects(id,email,business,actor,unsubscribed_at)
    select ${key()},target,'Email opt-out','note-optout',now() from hag.moderation
    where id=${token} and action in ('note:sent','note:uncertain','note:sending')
    on conflict(email) do update set unsubscribed_at=coalesce(prospects.unsubscribed_at,now()),follow_up=null
    returning id`;
  if (rows.length) await stopFollowUps(sqlDB(), { contact: rows[0].id });
  return !!rows.length;
}
