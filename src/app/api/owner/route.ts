import { z } from "zod";
import { admin, issueInvite } from "@/lib/launch";
import { route, RequestError, id } from "@/lib/api";
import { sqlDB, key } from "@/lib/pg";
import { processDueMail } from "@/lib/delivery";
import { stopFollowUps } from "@/lib/follow-ups";
export const maxDuration = 60;
export const GET = route(async (req) => {
  await admin(req);
  const db = sqlDB();
  const [
    members,
    requests,
    invites,
    mail,
    activity,
    demand,
    review,
    followUps,
  ] = await Promise.all([
    db`select m.id,m.email,m.source,m.campaign,m.medium,m.joined_at,d.profile->>'businessName' as name,d.profile->>'contactEmail' as contact,d.city,d.region,d.slug,d.verified,coalesce(to_timestamp((d.profile->'billing'->>'trialUntil')::double precision),d.trial_end) as trial_end,d.published,d.plan,d.status,(d.paid and d.status='active') as paid,d.profile->'billing'->>'cadence' as cadence,m.paused,
 (select count(*)::int from hag.inquiries where host_id=m.id) as leads,
 (select count(*)::int from hag.items where host_id=m.id) as items,
 (select coalesce(json_agg(json_build_object('name',item->>'name','category',item->>'category','id',id)), '[]'::json) from hag.items where host_id=m.id) as inventory
 from hag.members m left join hag.directory d on d.id=m.id order by m.joined_at desc`,
    db`select * from hag.requests order by resolved,created_at desc limit 500`,
    db`select code_hash,email,case when used_at is not null then plan end as plan,expires,used_at,redeemed is not null as started,expires<=now() as expired,canceled from hag.invites order by created_at desc limit 500`,
    db`select m.kind,m.state,m.id,h.email,m.attempts from hag.mail m join hag.members h on h.id=m.recipient_id where m.kind not in ('invite-follow-up-1','invite-follow-up-2') and m.state in ('failed','scheduled','sending') order by m.due limit 200`,
    db`select kind,sum(total)::int total from hag.activity where day>current_date-30 group by kind`,
    db`select listing as guide,count(*)::int as total from hag.requests where kind='gear' and created_at>now()-interval '30 days' group by listing order by total desc, listing limit 30`,
    db`select kind,created_at,host_id from hag.reviews where status='open' order by created_at desc limit 100`,
    db`select m.id,m.kind,m.state,m.due,m.completed,p.email,p.business
          from hag.mail m join hag.outreach o on o.id=m.recipient_id
          join hag.prospects p on p.id=o.prospect
          where m.kind in ('invite-follow-up-1','invite-follow-up-2')
            and m.state not in ('draft','off') and o.sent_at is not null
          order by (m.state in ('scheduled','sending')) desc,
          case when m.state in ('scheduled','sending') then m.due end asc,m.completed desc,m.id`,
  ]);
  return {
    members,
    requests,
    invites,
    mail,
    activity,
    demand,
    review,
    followUps,
  };
});
export const POST = route(async (req) => {
  const actor = await admin(req),
    db = sqlDB();
  const input = z
    .discriminatedUnion("action", [
      z.object({
        action: z.literal("invite"),
        email: z.email().max(254),
      }),
      z.object({
        action: z.enum([
          "pause",
          "restore",
          "resolve",
          "reopen",
          "revoke",
          "retry",
        ]),
        id,
      }),
      z.object({ action: z.literal("process") }),
    ])
    .parse(await req.json());
  if (input.action === "invite")
    return { code: await issueInvite(actor, input.email) };
  if (input.action === "process") {
    return { sent: await processDueMail() };
  }
  const target = input.id;
  await db.begin(async (tx) => {
    let changed;
    switch (input.action) {
      case "revoke":
        changed =
          await tx`update hag.invites set canceled=true where code_hash=${target} and redeemed is null returning email`;
        if (changed.length) await stopFollowUps(tx, { codeHash: target });
        break;
      case "resolve":
      case "reopen":
        changed =
          await tx`update hag.requests set resolved=${input.action === "resolve"} where id=${target} returning id`;
        break;
      case "retry":
        changed =
          await tx`update hag.mail set state='scheduled',due=now(),attempts=0 where id=${target} and kind not in ('invite-follow-up-1','invite-follow-up-2') and state='failed' returning id`;
        break;
      default:
        changed =
          await tx`update hag.members set paused=${input.action === "pause"} where id=${target} returning id`;
    }
    if (!changed.length)
      throw new RequestError("Record has changed. Refresh and try again.", 409);
    await tx`insert into hag.moderation(id,actor,target,action) values(${key()},${actor},${target},${input.action})`;
  });
  return { saved: true };
});
