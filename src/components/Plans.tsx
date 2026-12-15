"use client";
import { Check, ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/hooks";
import Link from "next/link";
import { type Plan, planIds, plans, itemLimitText } from "@/lib/plans";
export function Plans({
  choose,
  busy,
  current,
  count = 0,
}: {
  choose?: (plan: Plan) => void;
  busy?: boolean;
  current?: Plan | null;
  count?: number;
}) {
  const { user } = useAuth();
  return (
    <div className="plans">
      {planIds.map((id) => {
        const plan = plans[id],
          title =
            current === id
              ? "Current plan"
              : count > plan.limit
                ? "Below inventory size"
                : current
                  ? "Change plan"
                  : "Choose " + plan.title;
        return (
          <div
            key={id}
            className={"plan " + (id === "plus" ? "highlight" : "")}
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
              <strong>${plan.price}</strong> / month
            </p>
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
                disabled={busy || current === id || count > plan.limit}
                onClick={() => choose(id)}
              >
                {title}
              </button>
            ) : (
              <Link
                className="action"
                href={user ? "/dashboard/billing" : "/signup?plan=" + id}
                onClick={() => sessionStorage.setItem("host-plan", id)}
              >
                {title}
                <ArrowRight size={17} />
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
