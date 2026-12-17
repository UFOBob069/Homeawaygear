export type Cadence = "month" | "year";
export function isCadence(input: unknown): input is Cadence {
  return input === "month" || input === "year";
}
export const promoDays = 90;
export const plans = {
  starter: { title: "Starter", price: 5, annual: 50, limit: 5 },
  plus: { title: "Plus", price: 10, annual: 100, limit: 15 },
  unlimited: { title: "Unlimited", price: 20, annual: 200, limit: Infinity },
} as const;
export type Plan = keyof typeof plans;
export const planIds = Object.keys(plans) as Plan[];
// Preserve the supplier’s previous choice if it still fits. Otherwise start
// with the lowest-priced plan that can publish all their gear types.
export function trialPlan(count: number, choice?: Plan): Plan {
  if (choice && plans[choice].limit >= count) return choice;
  return planIds.find((id) => plans[id].limit >= count) ?? "unlimited";
}
export function amount(plan: Plan, cadence: Cadence = "month") {
  return cadence === "year" ? plans[plan].annual : plans[plan].price;
}
export function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && Object.hasOwn(plans, value);
}
export function limitFor(plan?: Plan | null) {
  return plans[isPlan(plan) ? plan : "starter"].limit;
}
export function itemLimitText(plan: Plan) {
  return plan === "unlimited"
    ? "Unlimited gear types"
    : "Up to " + plans[plan].limit + " gear types";
}
export function active(status?: string | null) {
  return status === "active" || status === "trialing";
}
