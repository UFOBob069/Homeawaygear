"use client";

import Link from "next/link";
import { useAuth, useProvider, useProviderItems, useLeads } from "@/lib/hooks";
import { Button } from "@/components/ui/Button";
import { Package, Inbox, Eye, CreditCard } from "lucide-react";

export default function DashboardOverview() {
  const { user } = useAuth();
  const { provider, loading } = useProvider(user?.uid);
  const { items } = useProviderItems(provider?.id);
  const { leads } = useLeads(provider?.id);

  if (loading) {
    return <div className="text-gray-500">Loading...</div>;
  }

  if (!provider) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-600">No provider profile found.</p>
        <Link href="/dashboard/onboarding" className="mt-4 inline-block">
          <Button>Complete Onboarding</Button>
        </Link>
      </div>
    );
  }

  const newLeads = leads.filter((l) => l.status === "new").length;
  const isPublished = provider.published;
  const subStatus = provider.subscriptionStatus;

  const stats = [
    {
      label: "Gear types",
      value: items.length,
      icon: Package,
      href: "/dashboard/items",
    },
    {
      label: "Inquiries",
      value: leads.length,
      icon: Inbox,
      href: "/dashboard/leads",
    },
    {
      label: "New inquiries",
      value: newLeads,
      icon: Inbox,
      href: "/dashboard/leads",
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      {/* Status banner */}
      <div
        className={`mt-4 rounded-lg p-4 ${
          isPublished
            ? "bg-emerald-50 border border-emerald-200"
            : "bg-yellow-50 border border-yellow-200"
        }`}
      >
        <div className="flex flex-wrap gap-4 items-center justify-between">
          <div className="flex items-center gap-3">
            <Eye
              className={`h-5 w-5 ${isPublished ? "text-emerald-600" : "text-yellow-600"}`}
            />
            <div>
              <p
                className={`font-medium ${isPublished ? "text-emerald-800" : "text-yellow-800"}`}
              >
                {isPublished
                  ? "Your storefront is live"
                  : "Your storefront is unpublished"}
              </p>
              <p
                className={`text-sm ${isPublished ? "text-emerald-600" : "text-yellow-600"}`}
              >
                {isPublished
                  ? `Visible at homeawaygear.com/p/${provider.slug}`
                  : subStatus
                    ? "Your subscription has lapsed. Please update billing."
                    : "Subscribe to publish your storefront and appear in search."}
              </p>
            </div>
          </div>
          {!isPublished && (
            <Link href="/dashboard/billing">
              <Button size="sm">
                <CreditCard className="mr-2 h-4 w-4" />
                {subStatus ? "Update Billing" : "Subscribe"}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="rounded-lg border bg-white p-6 shadow-sm hover:shadow-md transition"
          >
            <div className="flex items-center gap-3">
              <s.icon className="h-5 w-5 text-gray-400" />
              <p className="text-sm text-gray-600">{s.label}</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-gray-900">{s.value}</p>
          </Link>
        ))}
      </div>

      {/* Quick links */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {isPublished && (
          <Link
            href={`/p/${provider.slug}`}
            className="rounded-lg border bg-white p-4 hover:shadow-md transition"
            target="_blank"
          >
            <p className="font-medium text-gray-900">View Public Storefront</p>
            <p className="text-sm text-gray-500">See what travelers see</p>
          </Link>
        )}
        <Link
          href="/dashboard/storefront"
          className="rounded-lg border bg-white p-4 hover:shadow-md transition"
        >
          <p className="font-medium text-gray-900">Edit Storefront</p>
          <p className="text-sm text-gray-500">
            Update profile, images, and details
          </p>
        </Link>
      </div>
    </div>
  );
}
