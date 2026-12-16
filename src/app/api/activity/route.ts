import { route } from "@/lib/api";
import { sqlDB } from "@/lib/pg";
import { publicLimit, requireLaunch } from "@/lib/launch";
import { names } from "@/lib/analytics";
import { z } from "zod";
export const POST = route(async (req) => {
  requireLaunch();
  await publicLimit(req, "activity", 350);
  const { name, slug } = z
    .object({ name: z.enum(names), slug: z.string().max(130).optional() })
    .parse(await req.json());
  const db = sqlDB();
  let scope = "";
  if (name === "listing_view") {
    const [host] =
      await db`select id from hag.directory where slug=${slug || ""} and published`;
    if (!host) return { ok: false };
    scope = host.id;
  }
  await db`insert into hag.activity(kind,scope) values(${name},${scope}) on conflict(day,kind,scope) do update set total=hag.activity.total+1`;
  return { ok: true };
});
