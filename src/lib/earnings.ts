import { plans, type Plan, type Cadence } from "./plans";
export function comparison(
  amount: number,
  tier: Plan,
  cycle: Cadence = "month",
) {
  const cents = Math.max(0, Math.round(amount * 100));
  const rows = [
    [
      "HomeAwayGear",
      cycle === "year"
        ? Math.round((plans[tier].annual * 100) / 12)
        : plans[tier].price * 100,
    ],
    ["FriendWithA", Math.round(cents * 0.1)],
    ["BabyQuip", Math.round(cents * 0.22)],
  ] as const;
  return rows.map(([name, fee]) => ({
    name,
    fee: fee / 100,
    keep: (cents - fee) / 100,
  }));
}
