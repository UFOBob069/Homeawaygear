import type { MetadataRoute } from "next";
import { catalog } from "@/lib/catalog";
import { sitemapPaths } from "@/lib/guides";
import { origin } from "@/lib/seo";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { rentals } = await catalog();
  return sitemapPaths(rentals).map((path) => ({ url: origin + path }));
}
