"use client";
import { Publish } from "@/components/Publish";
import { track } from "@/lib/analytics";
import { version } from "@/lib/policies";
import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth, useProvider, useProviderItems } from "@/lib/hooks";
import { hostRequest } from "@/lib/host-client";
import {
  isPlan,
  planIds,
  trialPlan,
  plans,
  amount,
  itemLimitText,
  promoDays,
  type Plan,
  type Cadence,
} from "@/lib/plans";
import { Plans, BillingCycle, annualEnabled } from "@/components/Plans";
import { TicketCheck } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
const date = (ms: number) =>
  new Date(ms).toLocaleDateString("en-US", { dateStyle: "long" });
const enabled = process.env.NEXT_PUBLIC_HOST_BILLING === "enabled";
const directory = process.env.NEXT_PUBLIC_DIRECTORY_BACKEND === "supabase";

export default function Billing() {
  const { user } = useAuth(),
    { provider } = useProvider(user?.uid),
    { items } = useProviderItems(provider?.id);
  const [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [ready, setReady] = useState(false),
    [choice, setChoice] = useState<Plan>(),
    [cycle, setCycle] = useState<Cadence>(annualEnabled ? "year" : "month"),
    [code, setCode] = useState(""),
    [offer, setOffer] = useState<Plan>(),
    [confirmed, confirm] = useState(false),
    [error, setError] = useState(""),
    [estimated, setEstimated] = useState("");
  const savedCode = useRef("");
  const trial =
    provider?.subscriptionStatus === "trialing" &&
    !!provider.stripeSubscriptionId;
  const manage =
    !!provider?.stripeSubscriptionId &&
    !["canceled", "incomplete_expired"].includes(
      provider.subscriptionStatus || "",
    );
  useEffect(() => {
    const selected = sessionStorage.getItem("host-plan");
    if (isPlan(selected)) setChoice(selected);
    if (sessionStorage.getItem("host-cadence") === "month") setCycle("month");
    const saved = sessionStorage.getItem("hag-promo") || "";
    setCode(saved);
    if (/^HAG-[A-F0-9]{12}$/i.test(saved)) savedCode.current = saved;
    const params = new URLSearchParams(location.search);
    if (params.has("success"))
      setNote(
        "Checkout completed. Your listings will go live once Stripe confirms your subscription.",
      );
    if (params.has("canceled"))
      setNote("Checkout canceled. Your plan hasn’t changed.");
    setReady(true);
  }, []);
  useEffect(() => {
    if (!trial && !provider?.paid) return;
    for (const name of ["hag-promo", "hag-ref", "host-plan", "host-cadence"])
      sessionStorage.removeItem(name);
    if (sessionStorage.getItem("hag-checkout") === "yes") {
      sessionStorage.removeItem("hag-checkout");
      track(trial ? "trial_started" : "subscription_activated");
    }
  }, [trial, provider?.paid]);
  const canUsePromo =
    directory &&
    !!provider &&
    !provider.stripeSubscriptionId &&
    !provider.trialEnd;
  const canStart =
    enabled &&
    !!provider &&
    !!items.length &&
    !provider.paused &&
    (!directory || (provider.verified && provider.agreement === version));
  const apply = useCallback(
    async (value: string) => {
      setBusy(true);
      setError("");
      try {
        const result = await hostRequest("launch", {
          action: "promo",
          code: value.trim(),
        });
        if (
          !Array.isArray(result.plans) ||
          !planIds.every((p) => result.plans.includes(p))
        )
          throw Error("Please check your code.");
        setOffer(trialPlan(items.length, choice));
        confirm(false);
        setEstimated(date(Date.now() + promoDays * 86400000));
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [items.length, choice],
  );
  useEffect(() => {
    if (
      ready &&
      canUsePromo &&
      canStart &&
      code &&
      savedCode.current === code
    ) {
      savedCode.current = "";
      void apply(code);
    }
  }, [ready, canUsePromo, canStart, code, apply]);
  if (!provider || !ready) return null;
  const billing = provider.billing,
    frequency = billing?.cadence || "month";
  const rate = provider.plan
    ? "$" + amount(provider.plan, frequency) + " per " + frequency
    : "";
  function changeCode(value: string) {
    savedCode.current = "";
    setCode(value);
    setOffer(undefined);
    confirm(false);
    setError("");
    if (value.trim()) sessionStorage.setItem("hag-promo", value.trim());
    else sessionStorage.removeItem("hag-promo");
  }
  async function launch(plan?: Plan, cadence: Cadence = cycle) {
    if (
      plan &&
      canUsePromo &&
      code.trim() &&
      (!offer || offer !== plan || !confirmed)
    )
      return;
    setBusy(true);
    try {
      const { url } = plan
        ? await hostRequest("stripe/create-checkout-session", {
            plan,
            cadence,
            ...(offer && canUsePromo
              ? { promo: code.trim(), trialConsent: version }
              : {}),
          })
        : await hostRequest("stripe/portal", {});
      if (plan) {
        track("begin_checkout");
        sessionStorage.setItem("hag-checkout", "yes");
        sessionStorage.setItem("host-cadence", cadence);
        sessionStorage.setItem("host-plan", plan);
      }
      window.location.assign(url);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Supplier billing</h1>
      <p className="my-3">
        {provider.published ? "Your storefront is live. " : ""}You have{" "}
        {items.length} gear {items.length === 1 ? "type" : "types"}. Quantities
        don’t affect pricing.
      </p>
      {directory && <Publish host={provider} count={items.length} />}
      {!enabled && !manage && (
        <p className="notice">
          Publishing isn’t available yet. You can still save gear privately.
        </p>
      )}
      {!manage && note && (
        <p className="notice" role="status">
          {note}
        </p>
      )}
      {manage ? (
        <section className="offerBox launchPanel">
          <h2>
            {provider.plan ? plans[provider.plan].title : "Subscription"}{" "}
            {trial ? "· Free trial" : ""}
          </h2>
          {billing?.cancelAtEnd ? (
            <p>
              Cancellation scheduled. Access ends{" "}
              {date(billing.periodEnd * 1000)}.
            </p>
          ) : trial && billing?.trialUntil ? (
            <p>
              Cancel before <b>{date(billing.trialUntil * 1000)}</b> to avoid
              your first charge of {rate} plus applicable tax. Switching plans
              in Stripe keeps your original trial end date.
            </p>
          ) : provider.paid ? (
            <p>
              {rate} plus applicable tax
              {billing?.periodEnd
                ? " · Renews " + date(billing.periodEnd * 1000)
                : ""}
            </p>
          ) : (
            <p>Check your subscription and payment status in Stripe.</p>
          )}
          <button className="action" disabled={busy} onClick={() => launch()}>
            Manage billing in Stripe
          </button>
          <p>
            Change your plan or billing frequency, update your card, view
            invoices or cancel in Stripe. For help,{" "}
            <Link className="textLink" href="/support">
              contact support
            </Link>
            .
          </p>
        </section>
      ) : (
        <>
          {canUsePromo && (
            <section className="offerBox formFields launchPanel">
              {!offer ? (
                <form
                  className="launchPanel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void apply(code);
                  }}
                >
                  <label htmlFor="promo" className="font-bold">
                    Have a promo code?
                  </label>
                  <div className="codeEntry">
                    <input
                      id="promo"
                      placeholder="Enter your code"
                      autoComplete="off"
                      value={code}
                      maxLength={80}
                      disabled={busy}
                      onChange={(e) => changeCode(e.target.value)}
                    />
                    <button
                      className="action"
                      disabled={!canStart || busy || !code.trim()}
                    >
                      {busy ? "Checking…" : "Apply"}
                    </button>
                  </div>
                  {code.trim() && (
                    <p>
                      {canStart
                        ? "Apply your code before checkout."
                        : "Complete the steps above to apply your code."}{" "}
                      <button
                        className="textLink"
                        disabled={busy}
                        type="button"
                        onClick={() => changeCode("")}
                      >
                        Remove code
                      </button>
                    </p>
                  )}
                  {error && <p role="alert">{error}</p>}
                </form>
              ) : (
                <>
                  <div className="flex items-center gap-2 trialPrice font-bold">
                    <TicketCheck size={22} /> Code applied · All plans
                  </div>
                  <h2>Your first 90 days are free</h2>
                  <p>Choose your plan and how often to pay after the trial.</p>
                  <BillingCycle
                    value={cycle}
                    disabled={busy}
                    onChange={(v) => {
                      setCycle(v);
                      confirm(false);
                      sessionStorage.setItem("host-cadence", v);
                    }}
                  />
                  <fieldset className="trialPlans" disabled={busy}>
                    <legend className="sr-only">Choose your plan</legend>
                    {planIds.map((id) => {
                      const plan = plans[id],
                        fits = items.length <= plan.limit;
                      return (
                        <label key={id} className={fits ? "" : "tooSmall"}>
                          <input
                            type="radio"
                            name="trial-plan"
                            value={id}
                            checked={offer === id}
                            disabled={!fits}
                            onChange={() => {
                              setOffer(id);
                              setChoice(id);
                              confirm(false);
                              sessionStorage.setItem("host-plan", id);
                            }}
                          />
                          <span>
                            <strong>{plan.title}</strong>
                            <small>
                              {itemLimitText(id)}
                              {!fits ? " · Too small for your inventory" : ""}
                            </small>
                          </span>
                          <b>
                            ${amount(id, cycle)}/{cycle}
                          </b>
                        </label>
                      );
                    })}
                  </fieldset>
                  <p>
                    <b>$0 today</b> · Card required. If you start today, your
                    first payment is due around {estimated}. Stripe shows the
                    exact date at checkout.
                  </p>
                  <label className="checkRow">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={confirmed}
                      onChange={(e) => confirm(e.target.checked)}
                    />
                    <span>
                      I authorize the {plans[offer].title} plan at{" "}
                      <b>
                        ${amount(offer, cycle)} per {cycle}
                      </b>{" "}
                      plus applicable tax after 90 days, renewing automatically
                      until I cancel. I can cancel in Billing before the trial
                      ends to pay nothing.
                    </span>
                  </label>
                  {items.length > plans[offer].limit && (
                    <p role="alert">
                      Choose a plan that fits all your gear types.
                    </p>
                  )}
                  <button
                    className="action"
                    disabled={
                      !canStart ||
                      busy ||
                      !confirmed ||
                      items.length > plans[offer].limit
                    }
                    onClick={() => launch(offer)}
                  >
                    Continue to Stripe · $0 today
                  </button>
                  <button
                    type="button"
                    className="textLink"
                    disabled={busy}
                    onClick={() => changeCode("")}
                  >
                    Remove code and see regular plans
                  </button>
                </>
              )}
            </section>
          )}
          {(!canUsePromo || !code.trim()) && (
            <>
              <Plans
                choose={launch}
                busy={busy || !canStart}
                count={items.length}
                selected={choice}
                initialCycle={cycle}
                onCycle={setCycle}
              />
              <p>
                Pay the full monthly or annual price at checkout. Subscriptions
                renew automatically in USD, plus applicable tax, until canceled.
                Cancel in Billing before renewal to avoid the next charge.
                Rental payments go directly to you.
              </p>
            </>
          )}
        </>
      )}
    </>
  );
}
