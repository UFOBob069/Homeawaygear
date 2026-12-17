import type { Metadata } from "next";
export const origin = "https://www.homeawaygear.com";
export const homeTitle = "HomeAwayGear | Rent travel gear from local suppliers";
export const homeDescription =
  "Find baby gear, beach chairs, surfboards, bikes and more at your destination. Contact local suppliers directly to arrange pickup or delivery.";
export function pageMeta(
  path: string,
  title: string,
  description: string,
  options: { supplier?: boolean; privatePage?: boolean } = {},
): Metadata {
  const url = new URL(path, origin).href;
  const image = {
    url:
      origin +
      (options.supplier ? "/share-suppliers.jpg" : "/share-travel.jpg"),
    width: 1200,
    height: 630,
    alt: options.supplier
      ? "HomeAwayGear. Rent out your gear. Keep every dollar."
      : "HomeAwayGear. Pack light. Rent local.",
  };
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: !options.privatePage, follow: !options.privatePage },
    openGraph: {
      type: "website",
      siteName: "HomeAwayGear",
      locale: "en_US",
      url,
      title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
export function jsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
