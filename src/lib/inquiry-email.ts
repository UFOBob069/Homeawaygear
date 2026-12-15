import type { Lead } from "@/types";
export function inquiryEmail(
  recipient: string,
  lead: Pick<
    Lead,
    "customerName" | "customerEmail" | "message" | "destination" | "dates"
  >,
) {
  return {
    from: process.env.INQUIRY_FROM,
    to: [recipient],
    reply_to: lead.customerEmail,
    subject: "New gear inquiry · HomeAwayGear",
    text: [
      "You have a new inquiry on HomeAwayGear.",
      "From " + lead.customerName,
      lead.destination,
      lead.dates,
      lead.message,
      "Reply to this email to reach the traveler. Your reply will reveal your email address to them. You can also view this inquiry at https://www.homeawaygear.com/dashboard/leads",
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}
export async function notifyHost(
  id: string,
  ...args: Parameters<typeof inquiryEmail>
) {
  const token = process.env.RESEND_API_KEY;
  if (!token || !process.env.INQUIRY_FROM) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
        "Idempotency-Key": "inquiry-" + id,
      },
      body: JSON.stringify(inquiryEmail(...args)),
    });
    if (!res.ok)
      console.warn("Inquiry available in inbox only", id, res.status);
  } catch {
    console.warn("Mail delivery unavailable. Inquiry saved", id);
  }
}
