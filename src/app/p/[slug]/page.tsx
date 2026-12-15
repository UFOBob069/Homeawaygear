import { catalog } from "@/lib/catalog";
import { notFound } from "next/navigation";
import Directory from "@/components/Directory";
export const dynamic = "force-dynamic";
export default async function Store({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { hosts, rentals, demo } = await catalog(slug);
  if (!hosts.length) notFound();
  return <Directory rentals={rentals} host={hosts[0]} demo={demo} />;
}
