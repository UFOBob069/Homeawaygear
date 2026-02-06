"use client";

import { useState } from "react";
import { useAuth, useProvider } from "@/lib/hooks";
import { Button } from "@/components/ui/Button";
import { CreditCard, CheckCircle, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";

export default function BillingPage() {
  const { user } = useAuth();
  const { provider, loading } = useProvider(user?.uid);
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = async () => {
    if (!provider) return;
    setSubscribing(true);
    try {
      const res = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId: provider.id }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error(data.error || "Failed to create checkout session");
      }
    } catch (err) {
      toast.error("Network error");
    } finally {
      setSubscribing(false);
    }
  };

  if (loading) return <div className="text-gray-500">Loading...</div>;
  if (!provider) return <div className="text-gray-500">No provider profile found.</div>;

  const isActive = provider.subscriptionStatus === "active" || provider.subscriptionStatus === "trialing";

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900">Billing</h1>

      {/* Current status */}
      <div
        className={`mt-6 rounded-lg border p-6 ${
          isActive ? "bg-emerald-50 border-emerald-200" : "bg-white"
        }`}
      >
        <div className="flex items-start gap-3">
          {isActive ? (
            <CheckCircle className="h-6 w-6 text-emerald-600" />
          ) : (
            <AlertCircle className="h-6 w-6 text-yellow-600" />
          )}
          <div>
            <h2 className="font-semibold text-gray-900">
              {isActive ? "Active Subscription" : "No Active Subscription"}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {isActive
                ? "Your storefront is published and visible in search results."
                : "Subscribe to publish your storefront and appear in search results."}
            </p>
            {provider.subscriptionStatus && (
              <p className="mt-1 text-xs text-gray-500">
                Status: {provider.subscriptionStatus}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Subscription plan */}
      <div className="mt-6 rounded-lg border bg-white p-6">
        <h2 className="font-semibold text-gray-900">HomeAwayGear Provider Plan</h2>
        <div className="mt-4 flex items-baseline gap-1">
          <span className="text-4xl font-bold text-gray-900">$49</span>
          <span className="text-gray-500">/month</span>
        </div>
        <ul className="mt-4 space-y-2 text-sm text-gray-600">
          <li className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-500" />
            Beautiful, shareable storefront page
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-500" />
            Appear in traveler search results
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-500" />
            Unlimited items and categories
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-500" />
            Lead inbox with customer requests
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-500" />
            No commission on your rentals
          </li>
        </ul>

        {!isActive ? (
          <Button
            onClick={handleSubscribe}
            loading={subscribing}
            size="lg"
            className="mt-6 w-full"
          >
            <CreditCard className="mr-2 h-4 w-4" />
            Subscribe — $49/mo
          </Button>
        ) : (
          <div className="mt-6">
            <p className="text-sm text-gray-500">
              To manage your subscription, cancel, or update payment info,{" "}
              contact support or use the Stripe customer portal.
            </p>
            {/* In production, you'd link to Stripe's customer portal here */}
          </div>
        )}
      </div>
    </div>
  );
}
