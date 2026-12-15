export const plans = {
  starter: { title: "Starter", price: 5, limit: 5 },
  plus: { title: "Plus", price: 10, limit: 15 },
  unlimited: { title: "Unlimited", price: 20, limit: Infinity },
} as const;
export type Plan = keyof typeof plans;
export const planIds = Object.keys(plans) as Plan[];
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
