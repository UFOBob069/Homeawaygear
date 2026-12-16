import { checkoutReady } from "./src/lib/billing-config.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  env: {
    NEXT_PUBLIC_DIRECTORY_BACKEND: process.env.HAG_DATABASE_URL
      ? "supabase"
      : "firebase",
    NEXT_PUBLIC_ANNUAL_BILLING: checkoutReady(process.env, true)
      ? "enabled"
      : "pending",
    NEXT_PUBLIC_HOST_BILLING: checkoutReady() ? "enabled" : "pending",
  },
  async headers() {
    const local =
      process.env.NEXT_PUBLIC_EMULATORS === "true"
        ? " http://127.0.0.1:* ws://127.0.0.1:*"
        : "";
    const policy = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'self'",
      "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.googletagmanager.com https://*.stripe.com" +
        (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: blob: https:" + local,
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.stripe.com https://api.zippopotam.us https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com" +
        local,
      "frame-src 'self' https://*.firebaseapp.com https://*.stripe.com https://accounts.google.com" +
        local,
    ].join("; ");
    return [
      {
        source: "/:area(dashboard|admin|preview)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy", value: policy }],
      },
    ];
  },
};
export default nextConfig;
