import { optOut } from "@/lib/outreach";
export const dynamic = "force-dynamic";
function page(body: string) {
  return new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Email preferences · HomeAwayGear</title><main style="font:18px/1.5 system-ui;color:#122f3a;max-width:480px;margin:12vh auto;padding:28px"><strong>HomeAwayGear</strong>' +
      body +
      "</main></html>",
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Referrer-Policy": "no-referrer",
      },
    },
  );
}
export function GET() {
  return page(
    '<h1>Supplier invitations</h1><p>Stop recruitment emails. You’ll still get account and traveler messages if you list gear with us.</p><form method="post"><button style="padding:14px 20px;border:none;border-radius:24px;background:#007e78;color:white;font:inherit">Unsubscribe</button></form>',
  );
}
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const ok = await optOut((await params).token);
  return page(
    ok
      ? "<h1>You’re unsubscribed</h1><p>We’ve stopped recruitment emails for this address.</p>"
      : "<p>That link is invalid. Contact david@homeawaygear.com for help.</p>",
  );
}
