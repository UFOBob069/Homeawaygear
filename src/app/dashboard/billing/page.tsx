"use client";
import { Publish } from "@/components/Publish";
import { track } from "@/lib/analytics";
import { version } from "@/lib/policies";
import { useState, useEffect } from "react";
import { useAuth, useProvider, useProviderItems } from "@/lib/hooks";
import { hostRequest } from "@/lib/host-client";
import { isPlan, plans, type Plan } from "@/lib/plans";
import { Plans } from "@/components/Plans";
import toast from "react-hot-toast";
export default function Billing() {
  const { user } = useAuth(),
    { provider } = useProvider(user?.uid),
    { items } = useProviderItems(provider?.id);
  const [busy, setBusy] = useState(false),
    [note, setNote] = useState("");
  useEffect(() => {
    const choice = sessionStorage.getItem("host-plan");
    const params = new URLSearchParams(location.search);
    if (params.has("success")) {
      setNote(
        "Checkout returned. Your storefront goes live after Stripe confirms payment.",
      );
      sessionStorage.removeItem("host-plan");
    } else if (params.has("canceled"))
      setNote("Checkout canceled. Your plan hasn’t changed.");
    else if (isPlan(choice))
      setNote(
        "You chose " +
          plans[choice].title +
          ". Confirm your plan below to start checkout.",
      );
  }, []);
  useEffect(() => {
    if (provider?.paid && sessionStorage.getItem("hag-checkout") === "yes") {
      sessionStorage.removeItem("hag-checkout");
      track("subscription_activated");
    }
  }, [provider?.paid]);
  if (!provider) return null;
  const enabled = process.env.NEXT_PUBLIC_HOST_BILLING === "enabled";
  const live = provider.published;
  const manage =
    !!provider.stripeSubscriptionId &&
    !["canceled", "incomplete_expired"].includes(
      provider.subscriptionStatus || "",
    );
  async function launch(id?: Plan) {
    setBusy(true);
    try {
      const { url } = await hostRequest(
        manage || !id ? "stripe/portal" : "stripe/create-checkout-session",
        { plan: id },
      );
      if (id && !manage) {
        track("begin_checkout");
        sessionStorage.setItem("hag-checkout", "yes");
      }
      window.location.assign(url);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Host billing</h1>
      <p className="my-3">
        {!enabled
          ? "Compare monthly plans."
          : live
            ? "Your storefront is live."
            : "Get ready to publish."}{" "}
        You have {items.length} gear {items.length === 1 ? "type" : "types"}.
        Quantities don’t affect pricing.
      </p>
      {process.env.NEXT_PUBLIC_DIRECTORY_BACKEND === "supabase" && (
        <Publish host={provider} count={items.length} />
      )}
      {!enabled && (
        <p className="notice">
          You can save gear now. Paid publishing isn’t available yet. Your
          listings will stay private until you subscribe.
        </p>
      )}{" "}
      {enabled && note && !live && <p className="notice">{note}</p>}
      {provider.stripeCustomerId && (
        <button
          className="action mt-3"
          disabled={busy}
          onClick={() => launch()}
        >
          Manage billing in Stripe
        </button>
      )}
      <Plans
        choose={launch}
        busy={
          busy ||
          !enabled ||
          (!manage &&
            (!items.length ||
              !!provider.paused ||
              (process.env.NEXT_PUBLIC_DIRECTORY_BACKEND === "supabase" &&
                (!provider.verified || provider.agreement !== version))))
        }
        count={items.length}
        current={live && manage ? provider.plan : null}
      />
      <p>
        Subscriptions renew monthly in USD, plus applicable tax, until canceled.
        Rental payments go directly to you. Change plans in Stripe for immediate
        access with prorated charges or credits on your next invoice. Cancel
        anytime and keep access through the end of your paid month. After a
        downgrade, listings above the new limit are saved privately, newest
        first.
      </p>
    </>
  );
}
