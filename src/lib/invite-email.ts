import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  invitationCopy,
  invitationSender,
  replyAddress,
  type Recipient,
} from "./recruitment";

const preheader =
  "See how it works: list your gear, keep 100% of rental income, and try any plan free for 90 days.";
const site = "https://www.homeawaygear.com";
const image = site + "/email/";
const htmlSource = readFileSync(
  join(process.cwd(), "src/emails/invite.template.html"),
  "utf8",
).replaceAll("\r\n", "\n");
const textSource = readFileSync(
  join(process.cwd(), "src/emails/invite.txt"),
  "utf8",
).replaceAll("\r\n", "\n");
const date = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/Chicago",
});
const escapeHTML = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

type Invitation = Recipient & {
  subject: string;
  intro: string;
  email: string;
  address: string;
} & (
    | {
        sample?: false;
        code: string;
        id: string;
        optout: string;
        expires: string | Date;
      }
    | { sample: true }
  );

export function makeInvitation(data: Invitation) {
  const code = data.sample ? "SAMPLE-ONLY" : data.code;
  const url = data.sample
    ? site + "/p/sun-coast"
    : site +
      "/hosts?utm_source=invite&utm_medium=email&utm_campaign=trial90#promo=" +
      code +
      "&ref=" +
      data.id;
  const unsubscribe = data.sample
    ? ""
    : site + "/api/unsubscribe/" + data.optout;
  const subject = (data.sample ? "[Test] " : "") + data.subject;
  const redeemBy = data.sample ? "" : date.format(new Date(data.expires));
  const fields: Record<string, string> = {
    subject,
    preheader,
    first_name: data.contact.trim().split(/\s+/)[0] || "there",
    business_name: data.business,
    city: data.city.trim() || "your area",
    business_address: data.address.trim().replace(/\.$/, ""),
    promo_code: code,
    invite_url: url,
    redeem_by: redeemBy,
    unsubscribe_url: unsubscribe,
    hero_url: image + "invite-hero.png",
    logo_url: image + "logo.png",
    icon_baby_url: image + "icon-baby.png",
    icon_beach_url: image + "icon-beach.png",
    icon_bike_url: image + "icon-bike.png",
    intro: data.intro,
  };
  let html = htmlSource,
    text = textSource;
  // Leave the supplied typography intact unless the sender edited the opening.
  if (data.intro !== invitationCopy(data).intro) {
    html = html.replace(/Hi {{first_name}},[\s\S]*?{{city}}\./, "{{intro}}");
    text = text.replace(/Hi {{first_name}},[\s\S]*?{{city}}\./, "{{intro}}");
  }
  if (data.sample) {
    const notice = "This test opens a sample shop and cannot start a trial.";
    html = html
      .replace(/Your code <span.*?{{redeem_by}}<\/span>\./, notice)
      .replace(/ <a href="{{unsubscribe_url}}".*?<\/a>/, "");
    text = text
      .replace(/Your code .*?{{redeem_by}}\./, notice)
      .replace(/\nUnsubscribe: {{unsubscribe_url}}/, "");
  }
  // One pass only. Contact data can include dollar signs, braces or HTML.
  function fill(source: string, rich: boolean) {
    return source.replace(/{{([a-z_]+)}}/g, (_, name: string) => {
      if (!Object.hasOwn(fields, name))
        throw Error("Unknown invitation field " + name);
      const value = fields[name];
      if (!rich) return value;
      const safe = escapeHTML(value);
      return name === "intro" ? safe.replace(/\r?\n/g, "<br>") : safe;
    });
  }
  return {
    from: invitationSender,
    subject,
    preheader,
    text: fill(text, false),
    html: fill(html, true),
    redeemBy,
    unsubscribe,
    url,
    code,
    to: data.email,
    reply: replyAddress,
  };
}

export type MailPreview = ReturnType<typeof makeInvitation> & {
  id: string;
  fingerprint: string;
  resend: boolean;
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
