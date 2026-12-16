export const names = [
  "host_visit",
  "sign_up",
  "storefront_created",
  "first_item",
  "begin_checkout",
  "subscription_activated",
  "founding_activated",
  "listing_view",
  "generate_lead",
  "first_inquiry",
  "setup_request",
] as const;
export type EventName = (typeof names)[number];
export const ga = process.env.NEXT_PUBLIC_GA_ID;
type Google = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};
export function consent() {
  try {
    return (
      localStorage.getItem("hag-measure") === "yes" &&
      !(navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl
    );
  } catch {
    return false;
  }
}
export function rememberCampaign() {
  if (!consent()) return;
  const url = new URL(location.href);
  const fields = Object.fromEntries(
    ["source", "campaign", "medium"].flatMap((name) => {
      const value = url.searchParams.get("utm_" + name);
      return value && /^[A-Za-z0-9_-]{1,64}$/.test(value)
        ? [[name, value]]
        : [];
    }),
  );
  if (Object.keys(fields).length)
    sessionStorage.setItem("hag-campaign", JSON.stringify(fields));
}
export function campaign() {
  try {
    return consent()
      ? JSON.parse(sessionStorage.getItem("hag-campaign") || "{}")
      : {};
  } catch {
    return {};
  }
}
export function track(name: EventName, slug?: string) {
  if (!consent()) return;
  const clean =
    location.origin +
    (location.pathname.startsWith("/p/") ? "/storefront" : location.pathname);
  (window as Google).gtag?.("event", name, {
    page_location: clean,
    page_referrer: "",
    page_title: "HomeAwayGear",
  });
  void fetch("/api/activity", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, slug }),
    keepalive: true,
  }).catch(() => {});
}
export function initGA() {
  if (!ga || !/^G-[A-Z0-9]+$/.test(ga) || !consent()) return;
  const w = window as Google;
  if (w.gtag) return;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () {
    w.dataLayer!.push(arguments);
  };
  const tags = campaign();
  const settings = {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: location.origin + "/",
    page_referrer: "",
    page_title: "HomeAwayGear",
    campaign_source: tags.source,
    campaign_medium: tags.medium,
    campaign_name: tags.campaign,
  };
  // Upgraded GTM containers may initialize before the page's config command.
  // Set defaults first and keep the same three flags off in the GA destination.
  w.gtag("set", settings);
  w.gtag("js", new Date());
  w.gtag("config", ga, settings);
  const script = document.createElement("script");
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + ga + "&v=2";
  script.referrerPolicy = "no-referrer";
  script.async = true;
  document.head.appendChild(script);
}
export function observe(path: string) {
  if (!consent() || path === "/admin" || path === "/preview") return;
  rememberCampaign();
  initGA();
  if (path === "/hosts") track("host_visit");
  (window as Google).gtag?.("event", "page_view", {
    page_location:
      location.origin + (path.startsWith("/p/") ? "/storefront" : path),
    page_referrer: "",
    page_title: "HomeAwayGear",
  });
}
