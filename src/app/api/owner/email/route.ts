import { admin, quota } from "@/lib/launch";
import { route } from "@/lib/api";
import { sqlDB } from "@/lib/pg";
import { emailReady, emailInput, processNote } from "@/lib/admin-email";

export const GET = route(async (req) => {
  await admin(req);
  const recent =
    await sqlDB()`select target as email,substring(action from 6) as status,created_at
    from hag.moderation where action like 'note:%' order by created_at desc limit 12`;
  return { recent, configured: emailReady() };
});
export const POST = route(async (req) => {
  const actor = await admin(req);
  const input = emailInput.parse(await req.json());
  await quota(
    "owner-email-" + input.action + "-" + actor,
    input.action === "send" ? 20 : 60,
    60,
  );
  return processNote(actor, input);
});
