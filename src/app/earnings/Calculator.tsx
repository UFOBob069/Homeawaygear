"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { annualEnabled, BillingCycle } from "@/components/Plans";
import {
  type Cadence,
  plans,
  planIds,
  type Plan,
  itemLimitText,
} from "@/lib/plans";
import { comparison } from "@/lib/earnings";
const fmt = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n % 1 ? 2 : 0,
  });
export default function Calculator() {
  const [cycle, setCycle] = useState<Cadence>(annualEnabled ? "year" : "month");
  const [gross, setGross] = useState("500"),
    [tier, select] = useState<Plan>("starter");
  const revenue = Math.max(0, Math.min(1000000, Number(gross) || 0)),
    rows = comparison(revenue, tier, cycle);
  return (
    <section className="feeCalc">
      <div>
        <h2>Your rental business</h2>
        <label htmlFor="income">Monthly gear rental revenue</label>
        <div className="dollar">
          $
          <input
            id="income"
            type="number"
            inputMode="decimal"
            value={gross}
            min={0}
            max={1000000}
            step={0.01}
            onChange={(e) => setGross(e.target.value)}
            onBlur={() => setGross(String(revenue))}
          />
        </div>
        <input
          type="range"
          aria-label="Adjust monthly rental revenue"
          value={Math.min(revenue, 5000)}
          min="0"
          max="5000"
          step="25"
          onChange={(e) => setGross(e.target.value)}
        />
        <p className="spread">
          <span>$0</span>
          <span>$5,000</span>
        </p>
        <BillingCycle value={cycle} onChange={setCycle} />
        <fieldset>
          <legend>How many gear types?</legend>
          {planIds.map((key, i) => (
            <label key={key} className={tier === key ? "chosen" : ""}>
              <input
                type="radio"
                name="tier"
                checked={tier === key}
                onChange={() => select(key)}
              />
              <img
                alt=""
                width="38"
                height="38"
                src={"/categories/" + ["baby", "camp", "water"][i] + ".webp"}
              />
              <span>{itemLimitText(key)}</span>
              <b>
                {cycle === "year"
                  ? fmt(plans[key].annual) + "/yr"
                  : fmt(plans[key].price) + "/mo"}
              </b>
            </label>
          ))}
        </fieldset>
        <small>Multiple copies of the same item count once.</small>
      </div>
      <div className="keep" aria-live="polite">
        <p>After your {plans[tier].title} listing fee</p>
        <strong>{fmt(rows[0].keep)}</strong>
        <span> / month</span>
        {rows.map(({ name, fee, keep }, i) => (
          <div className="bar" key={name}>
            <div className="spread">
              <b>{name}</b>
              <b>{fmt(keep)}</b>
            </div>
            <div className="track">
              <div
                style={{
                  width:
                    (revenue ? Math.max(0, (keep / revenue) * 100) : 0) + "%",
                }}
              />
            </div>
            <small>
              {fmt(fee)}{" "}
              {i
                ? i === 1
                  ? "service fee at 10%"
                  : "platform fee at 22%"
                : cycle === "year"
                  ? "monthly average · paid annually"
                  : "flat fee · 0% commission"}
            </small>
          </div>
        ))}
        <Link className="action" href="/hosts#plans">
          Explore supplier plans <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
