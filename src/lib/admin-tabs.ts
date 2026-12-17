export const tabs = {
  suppliers: "Suppliers",
  recruitment: "Recruitment",
  requests: "Requests",
  compose: "Compose email",
  "promo-codes": "Promo codes",
  inventory: "Inventory",
  activity: "Activity",
  delivery: "Delivery",
} as const;
export function adminTab(hash: string): keyof typeof tabs {
  const key = hash.toLowerCase().replace(/^#/, "");
  return Object.hasOwn(tabs, key) ? (key as keyof typeof tabs) : "suppliers";
}
export function adminUrl(hash: string, login = false) {
  const key = adminTab(hash);
  return (
    (login ? "/login?next=admin" : "/admin") +
    (key === "suppliers" ? "" : "#" + key)
  );
}
