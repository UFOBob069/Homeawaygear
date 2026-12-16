"use client";
import { useState } from "react";
import { Check, ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/hooks";
import Link from "next/link";
import {
  type Plan,
  planIds,
  plans,
  itemLimitText,
  amount,
  type Cadence,
} from "@/lib/plans";
export const annualEnabled =
  process.env.NEXT_PUBLIC_ANNUAL_BILLING === "enabled";
export function BillingCycle({
  value,
  onChange,
  disabled,
}: {
  value: Cadence;
  onChange: (c: Cadence) => void;
  disabled?: boolean;
}) {
  if (!annualEnabled) return null;
  return (
    <div className="cycleSwitch" role="group" aria-label="Billing frequency">
      {(["month", "year"] as const).map((c) => (
        <button
          key={c}
          type="button"
          disabled={disabled}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
        >
          {c === "year" ? (
            <>
              Annual <span>Save 2 months</span>
            </>
          ) : (
            "Monthly"
          )}
        </button>
      ))}
    </div>
  );
}
export function Plans({
  choose,
  busy,
  selected,
  initialCycle,
  onCycle,
  count = 0,
}: {
  choose?: (plan: Plan, cycle: Cadence) => void;
  busy?: boolean;
  selected?: Plan | null;
  initialCycle?: Cadence;
  onCycle?: (c: Cadence) => void;
  count?: number;
}) {
  const { user } = useAuth();
  const [cycle, change] = useState<Cadence>(
    annualEnabled ? initialCycle || "year" : "month",
  );
  return (
    <>
      <BillingCycle
        value={cycle}
        onChange={(c) => {
          change(c);
          onCycle?.(c);
          sessionStorage.setItem("host-cadence", c);
        }}
      />
      <div className="plans">
        {planIds.map((id) => {
          const plan = plans[id],
            title =
              count > plan.limit
                ? "Below inventory size"
                : (selected === id ? "Continue with " : "Choose ") + plan.title;
          return (
            <div
              key={id}
              className={
                "plan " + ((selected || "plus") === id ? "highlight" : "")
              }
            >
              <img
                width="68"
                height="68"
                alt=""
                src={
                  "/categories/" +
                  { starter: "baby", plus: "camp", unlimited: "all" }[id] +
                  ".webp"
                }
              />
              <h3>{plan.title}</h3>
              <p>
                <strong>${amount(id, cycle)}</strong> / {cycle}
              </p>
              <div className="planCost">
                {cycle === "year" ? (
                  <>
                    ${(plan.annual / 12).toFixed(2)}/mo equivalent ·{" "}
                    <b>Save ${12 * plan.price - plan.annual}</b>
                  </>
                ) : (
                  "Billed monthly"
                )}
              </div>
              <ul>
                <li>
                  <Check />
                  {itemLimitText(id)}
                </li>
                <li>
                  <Check />
                  Any quantity per type
                </li>
                <li>
                  <Check />
                  0% rental commission
                </li>
              </ul>
              {choose ? (
                <button
                  className="action"
                  disabled={busy || count > plan.limit}
                  onClick={() => choose(id, cycle)}
                >
                  {title}
                </button>
              ) : (
                <Link
                  className="action"
                  href={
                    user
                      ? "/dashboard/billing"
                      : "/signup?plan=" + id + "&cadence=" + cycle
                  }
                  onClick={() => {
                    sessionStorage.setItem("host-plan", id);
                    sessionStorage.setItem("host-cadence", cycle);
                  }}
                >
                  {title}
                  <ArrowRight size={17} />
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
