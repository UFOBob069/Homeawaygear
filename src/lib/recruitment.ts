export const invitationSender =
  "David at HomeAwayGear <david@notify.homeawaygear.com>";
export const replyAddress = "david@homeawaygear.com";
export const requestLink = "https://www.homeawaygear.com/invite";
export const contactHeader = "business,email,contact,city";
export type FollowUp = {
  kind: "invite-follow-up-1" | "invite-follow-up-2";
  state:
    | "scheduled"
    | "sent"
    | "failed"
    | "uncertain"
    | "sending"
    | "skipped"
    | "canceled";
  due: string;
  completed: string | null;
};
export function followUpLabel(job: FollowUp) {
  const number = job.kind === "invite-follow-up-1" ? 1 : 2;
  const state = job.state === "uncertain" ? "check delivery" : job.state;
  const date = new Date(job.completed || job.due).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Chicago",
  });
  return "Follow-up " + number + " · " + state + " · " + date;
}
export type Prospect = {
  followUps?: FollowUp[];
  autoFollowUps?: boolean | null;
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
export type Recipient = Pick<Prospect, "business" | "city" | "contact">;

export function invitationCopy(p: Recipient) {
  const firstName = p.contact.trim().split(/\s+/)[0];
  const greeting = firstName || "there";
  const city = p.city.trim() || "your area";
  return {
    subject:
      (firstName ? firstName + ", an" : "An") + " invitation for " + p.business,
    intro:
      "Hi " +
      greeting +
      ",\n\nI'm David, the founder of HomeAwayGear. I'd love to invite " +
      p.business +
      " to be listed on our site for travelers visiting " +
      city +
      ".",
  };
}

export function canResend(p: Prospect) {
  return !!(
    p.permission &&
    p.consent_at &&
    p.outreach_id &&
    p.state === "sent" &&
    p.active_code &&
    !p.expired &&
    !p.canceled &&
    !p.unsubscribed_at &&
    !p.joined &&
    !p.signup_at &&
    !p.started &&
    !p.used_at &&
    !p.paid
  );
}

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
