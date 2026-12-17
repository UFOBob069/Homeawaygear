import { pageMeta } from "@/lib/seo";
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
  if (!host) notFound();
  const place = [host.city, host.state].filter(Boolean).join(", ");
  const title = host.name + " · Gear rentals in " + place + " | HomeAwayGear";
  return pageMeta(
    "/p/" + encodeURIComponent(host.slug),
    title,
    host.sample
      ? "Explore a sample HomeAwayGear storefront. Example listings can’t accept rental requests."
      : host.about.slice(0, 160) ||
          "See gear, rates and handoff options from " +
            host.name +
            " in " +
            place +
            ".",
    { privatePage: !!host.sample || !rentals.length },
  );
}
export default async function Store({ params }: Props) {
  const { slug } = await params;
  const { hosts, rentals, demo } = await getStore(slug);
  if (!hosts.length) notFound();
  return <Directory rentals={rentals} host={hosts[0]} demo={demo} />;
}
