"use client";
import Link from "next/link";
import { useAuth, useProvider, useProviderItems, useLeads } from "@/lib/hooks";
import { ArrowRight, Package, Inbox, Store, CreditCard } from "lucide-react";
import { limitFor } from "@/lib/plans";

export default function DashboardOverview() {
  const { user } = useAuth(),
    { provider } = useProvider(user?.uid);
  const { items } = useProviderItems(provider?.id),
    { leads } = useLeads(provider?.id);
  if (!provider) return <p>Loading your storefront…</p>;
  const limit = limitFor(provider.plan);
  const unread = leads.filter((l) => l.status === "new").length;
  return (
    <div className="overview">
      <section className="dashboardCover">
        <div>
          {provider.logo && (
            <img className="profileAvatar" alt="" src={provider.logo} />
          )}
          <span>{provider.published ? "Published" : "Private draft"}</span>
          <h1>{provider.businessName}</h1>
          <Link
            href={
              provider.published
                ? "/p/" + provider.slug
                : "/dashboard/storefront"
            }
          >
            {provider.published ? "View storefront" : "Edit storefront"}
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      {!provider.published && items.length > 0 && (
        <p className="notice">
          Your listings are private.{" "}
          <Link href="/preview" className="textLink">
            Preview
          </Link>{" "}
          ·{" "}
          <Link className="textLink" href="/dashboard/billing">
            Check publishing steps
          </Link>
        </p>
      )}
      <section className="hostStats">
        <Link href="/dashboard/items">
          <Package />
          <span>Gear types</span>
          <strong>
            {items.length}
            {Number.isFinite(limit) && <small> / {limit}</small>}
          </strong>
        </Link>
        <Link href="/dashboard/leads">
          <Inbox />
          <span>Inquiries</span>
          <strong>
            {leads.length}
            <small> · {unread} new</small>
          </strong>
        </Link>
      </section>
      <h2>Manage your storefront</h2>
      {[
        {
          title: items.length ? "Manage your gear" : "Add your first listing",
          sub: "Photos, rates, quantities, seasons and sold-out status",
          icon: Package,
          url: "items",
        },
        {
          title: "Edit storefront",
          sub: "Name, photo, website, pickup and delivery",
          icon: Store,
          url: "storefront",
        },
        {
          title: "Plans and billing",
          sub: provider.published
            ? "Manage your supplier subscription"
            : "Review listing plans",
          icon: CreditCard,
          url: "billing",
        },
      ].map(({ title, sub, icon: Icon, url }) => (
        <Link className="hostRow" key={url} href={"/dashboard/" + url}>
          <Icon />
          <div>
            <b>{title}</b>
            <p>{sub}</p>
          </div>
          <ArrowRight size={18} />
        </Link>
      ))}
    </div>
  );
}
