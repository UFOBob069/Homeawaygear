import { processDueMail } from "@/lib/delivery";
export const maxDuration = 60;
export async function GET(request: Request) {
  const token = process.env.CRON_SECRET;
  if (!token || request.headers.get("authorization") !== "Bearer " + token)
    return new Response(null, { status: 401 });
  return Response.json(
    { processed: await processDueMail() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
