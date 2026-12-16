import { amount, plans, type Plan } from "./plans";
export const replyAddress = "david@homeawaygear.com";
export const requestLink = "https://www.homeawaygear.com/invite";
export const contactHeader = "business,email,contact,city";
export type Prospect = {
  id: string;
  email: string;
  business: string;
  contact: string;
  city: string;
  notes: string;
  follow_up: string | null;
  permission: string | null;
  consent_at: string | null;
  unsubscribed_at: string | null;
  outreach_id?: string;
  plan?: Plan;
  state?: "draft" | "sending" | "sent" | "failed" | "uncertain";
  sent_at?: string;
  signup_at?: string;
  used_at?: string;
  paid?: boolean;
  published?: boolean;
  canceled?: boolean;
  expired?: boolean;
  started?: boolean;
  subject?: string;
  intro?: string;
  joined?: boolean;
  active_code?: boolean;
};
export function stage(p: Prospect) {
  if (p.unsubscribed_at) return "Opted out";
  if (p.paid) return "Paid";
  if (p.used_at) return "Trial started";
  if (p.signup_at) return "Signed up via email";
  if (p.joined) return "Existing account";
  if (p.canceled) return "Revoked";
  if (p.expired) return "Expired";
  if (p.started) return "Checkout started";
  if (p.state === "sent") return "Sent";
  if (p.state === "failed") return "Failed";
  if (p.state === "uncertain" || p.state === "sending") return "Check delivery";
  if (p.state === "draft") return "Draft";
  if (p.active_code) return "Code issued";
  return p.permission ? "Ready to invite" : "Prospect";
}
export function invitationCopy(
  p: Pick<Prospect, "business" | "city" | "contact">,
) {
  return {
    subject: "90 days free on HomeAwayGear for " + p.business,
    intro:
      "Hi " +
      (p.contact || "there") +
      ",\n\nI'd love to feature " +
      p.business +
      " on HomeAwayGear. Travelers" +
      (p.city ? " visiting " + p.city : "") +
      " can find your gear, see your rates and contact you directly. You keep 100% of your rental income.\n\nSend me your website if you'd like help adding your first listings.",
  };
}
export function makeInvitation(data: {
  subject: string;
  intro: string;
  email: string;
  plan: Plan;
  code: string;
  id: string;
  address: string;
  optout: string;
  expires: string;
}) {
  const { subject, intro, email, plan, code, id, address, optout, expires } =
    data;
  const url =
    "https://www.homeawaygear.com/hosts?utm_source=invite&utm_medium=email&utm_campaign=trial90#promo=" +
    code +
    "&ref=" +
    id;
  const unsubscribe = "https://www.homeawaygear.com/api/unsubscribe/" + optout;
  const text = [
    intro,
    "Your first 90 days of " +
      plans[plan].title +
      " are free. Sign up with " +
      email +
      " and use that address for inquiries. This private link applies your code in Billing.",
    url,
    "Your code is " +
      code +
      ". Start checkout before " +
      new Date(expires).toUTCString() +
      ".",
    "Card required. Pay $0 today. After 90 days your plan automatically renews at $" +
      amount(plan, "month") +
      "/month or $" +
      amount(plan, "year") +
      "/year, plus applicable tax, based on your choice at checkout. Cancel in Billing before the trial ends to avoid a charge.",
    "David\nHomeAwayGear\n" + replyAddress,
    "Promotional invitation from HomeAwayGear · Eagan Digital LLC\n" +
      address +
      "\nYou requested a supplier invitation. Unsubscribe from recruitment emails at " +
      unsubscribe,
  ].join("\n\n");
  return {
    subject,
    text,
    unsubscribe,
    url,
    code,
    to: email,
    reply: replyAddress,
  };
}
export type MailPreview = ReturnType<typeof makeInvitation> & {
  id: string;
  fingerprint: string;
  from: string;
};
export function signupReferral() {
  try {
    const ref = sessionStorage.getItem("hag-ref"),
      code = sessionStorage.getItem("hag-promo");
    return ref &&
      code &&
      /^[a-f0-9]{32}$/i.test(ref) &&
      /^HAG-[A-F0-9]{12}$/i.test(code)
      ? { ref, code }
      : {};
  } catch {
    return {};
  }
}
