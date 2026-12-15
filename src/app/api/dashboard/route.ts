import { owner, route, RequestError, id } from "@/lib/api";
import { dashboard, sqlDB, usePostgres } from "@/lib/pg";
import { z } from "zod";
export const GET = route(async (req) => {
  const uid = await owner(req);
  if (!usePostgres) throw new RequestError("Not available", 404);
  return dashboard(uid);
});
export const PATCH = route(async (req) => {
  const uid = await owner(req);
  if (!usePostgres) throw new RequestError("Not available", 404);
  const { lead, status } = z
    .object({ lead: id, status: z.enum(["new", "contacted", "closed"]) })
    .parse(await req.json());
  const changed =
    await sqlDB()`update hag.inquiries set status=${status} where id=${lead} and host_id=${uid} returning id`;
  if (!changed.length) throw new RequestError("Inquiry not found.", 404);
  return { saved: true };
});
