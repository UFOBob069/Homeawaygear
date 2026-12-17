import { planIds, plans } from "./plans";
export const invitationSender =
  "David at HomeAwayGear <david@notify.homeawaygear.com>";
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
    subject: "An invitation for " + p.business,
    intro:
      "Hi " +
      (p.contact || "there") +
      ",\n\nI’m David, the founder of HomeAwayGear. We help travelers" +
      (p.city ? " visiting " + p.city : "") +
      " find local rental businesses like yours.\n\nI’d love to feature " +
      p.business +
      " on our site. You set your prices, handle bookings directly and keep 100% of your rental income.",
  };
}

const escapeHTML = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const paragraph = (s: string) =>
  '<p style="margin:0 0 16px">' +
  escapeHTML(s).replace(/\r?\n/g, "<br>") +
  "</p>";
const link = (url: string, label: string) =>
  '<a style="color:#006b63;text-decoration:underline" href="' +
  escapeHTML(url) +
  '">' +
  escapeHTML(label) +
  "</a>";

type Letter = {
  subject: string;
  intro: string;
  email: string;
  address: string;
};
type Invitation = Letter &
  (
    | {
        sample?: false;
        code: string;
        id: string;
        optout: string;
        expires: string;
      }
    | { sample: true }
  );
export function makeInvitation(data: Invitation) {
  const { subject, intro, email, address } = data;
  const code = data.sample ? "SAMPLE-ONLY" : data.code;
  const url = data.sample
    ? "https://www.homeawaygear.com/p/sun-coast"
    : "https://www.homeawaygear.com/hosts?utm_source=invite&utm_medium=email&utm_campaign=trial90#promo=" +
      code +
      "&ref=" +
      data.id;
  const unsubscribe = data.sample
    ? ""
    : "https://www.homeawaygear.com/api/unsubscribe/" + data.optout;
  const offer =
    "Your first 90 days are free on any plan. Choose Starter, Plus or Unlimited and pay monthly or annually after your trial.";
  const action = data.sample
    ? "View an example storefront"
    : "Set up your HomeAwayGear storefront";
  const instructions = data.sample
    ? "This is a test invitation. The link opens a sample shop and code " +
      code +
      " won’t start a trial."
    : "Use " +
      email +
      " for your account and inquiries. Your link adds code " +
      code +
      " in Billing. Start checkout before " +
      new Date(data.expires).toUTCString() +
      ".";
  const signature =
    "If you’d like help getting set up, just reply to this email.\n\nDavid\nHomeAwayGear\n" +
    replyAddress;
  const rates = planIds
    .map(
      (id) =>
        plans[id].title +
        " $" +
        plans[id].price +
        "/month or $" +
        plans[id].annual +
        "/year",
    )
    .join(" · ");
  const terms =
    "Card required. Pay $0 today. After 90 days your plan renews automatically at your chosen rate, plus applicable tax. Cancel in Billing before your trial ends to avoid a charge.\n" +
    rates;
  const footer =
    "Promotional invitation from HomeAwayGear · Eagan Digital LLC\n" + address;
  const optout = "Unsubscribe from supplier invitations";
  const text = [
    intro,
    offer,
    action + "\n" + url,
    instructions,
    signature,
    terms,
    footer + (unsubscribe ? "\n" + optout + "\n" + unsubscribe : ""),
  ].join("\n\n");
  // Keep the note readable without remote images. Only our own URLs become links.
  const html =
    '<div style="font:16px/1.55 Arial,sans-serif;color:#20343e;max-width:580px;overflow-wrap:anywhere">' +
    intro
      .split(/\r?\n\r?\n/)
      .map(paragraph)
      .join("") +
    paragraph(offer) +
    '<p style="margin:0 0 14px">' +
    link(url, action) +
    "</p>" +
    paragraph(instructions) +
    paragraph(signature) +
    '<div style="border-top:1px solid #dce4e6;padding-top:14px;font-size:13px;color:#536570">' +
    paragraph(terms) +
    paragraph(footer) +
    (unsubscribe ? link(unsubscribe, optout) : "") +
    "</div></div>";
  return {
    from: invitationSender,
    subject: data.sample ? "[Test] " + subject : subject,
    text,
    html,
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
};

export function invitationPayload(mail: ReturnType<typeof makeInvitation>) {
  return {
    from: mail.from,
    to: [mail.to],
    reply_to: mail.reply,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    ...(mail.unsubscribe
      ? {
          headers: {
            "List-Unsubscribe": "<" + mail.unsubscribe + ">",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }
      : {}),
  };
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
