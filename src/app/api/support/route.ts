import { z } from "zod";
import { key, sqlDB } from "@/lib/pg";
import { route } from "@/lib/api";
import { publicLimit, requireLaunch, quota } from "@/lib/launch";
export const POST = route(async (req) => {
  requireLaunch();
  await publicLimit(req, "support", 12);
  const input = z
    .object({
      kind: z.enum(["support", "setup", "privacy", "report", "gear"]),
      email: z.email().max(254),
      message: z.string().trim().min(5).max(2400),
      website: z.union([
        z.literal(""),
        z.url({ protocol: /^https?$/ }).max(500),
      ]),
      listing: z.string().regex(/^[A-Za-z0-9_-]{0,320}$/),
      company_site: z.literal(""),
    })
    .refine(
      (v) =>
        v.kind === "gear"
          ? /^[a-z0-9]+(?:-[a-z0-9]+)*--[a-z0-9]+(?:-[a-z0-9]+)*$/.test(
              v.listing,
            )
          : v.listing.length <= 128,
      "Choose a valid guide or listing.",
    )
    .parse(await req.json());
  await quota("help-" + input.email.toLowerCase(), 5);
  const ref = key();
  await sqlDB()`insert into hag.requests(id,kind,email,message,website,listing) values(${ref},${input.kind},${input.email},${input.message},${input.website},${input.listing})`;
  return { ref };
});
