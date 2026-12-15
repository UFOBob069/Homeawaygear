import type { MetadataRoute } from "next";
import { catalog } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { rentals } = await catalog();
  const paths = new Set(["/", "/hosts", "/earnings"]);
  for (const { host } of rentals)
    if (!host.sample) paths.add("/p/" + encodeURIComponent(host.slug));
  return Array.from(paths, (path) => ({
    url: "https://www.homeawaygear.com" + path,
  }));
}
