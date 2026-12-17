import { pageMeta, homeTitle, homeDescription } from "@/lib/seo";
import { catalog } from "@/lib/catalog";
import Directory from "@/components/Directory";
export const metadata = pageMeta("/", homeTitle, homeDescription);
export const dynamic = "force-dynamic";
export default async function Home() {
  const { rentals, demo } = await catalog().catch(async (error: unknown) => {
    console.error(
      "Directory temporarily unavailable",
      error instanceof Error ? error.name : "unknown",
    );
    const { samples } = await import("@/lib/samples");
    return { rentals: samples, demo: true };
  });
  return <Directory rentals={rentals} demo={demo} />;
}
