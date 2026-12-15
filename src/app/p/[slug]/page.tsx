import { catalog } from "@/lib/catalog";
import { notFound } from "next/navigation";
import Directory from "@/components/Directory";
export const dynamic = "force-dynamic";
import { cache } from "react";
const getStore = cache((slug: string) => catalog(slug));
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const {
    hosts: [host],
    rentals,
  } = await getStore(slug);
  if (!host || host.sample || !rentals.length)
    return { robots: { index: false } };
  return {
    title:
      host.name +
      " · Gear rentals in " +
      host.city +
      ", " +
      host.state +
      " | HomeAwayGear",
    description: host.about.slice(0, 160),
    alternates: { canonical: "/p/" + encodeURIComponent(host.slug) },
  };
}
export default async function Store({ params }: Props) {
  const { slug } = await params;
  const { hosts, rentals, demo } = await getStore(slug);
  if (!hosts.length) notFound();
  return <Directory rentals={rentals} host={hosts[0]} demo={demo} />;
}
