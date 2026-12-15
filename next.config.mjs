/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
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
      "script-src 'self' 'unsafe-inline' https://apis.google.com https://*.stripe.com" +
        (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: blob: https:" + local,
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.stripe.com https://api.zippopotam.us" +
        local,
      "frame-src 'self' https://*.firebaseapp.com https://*.stripe.com https://accounts.google.com" +
        local,
    ].join("; ");
    return [
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy", value: policy }],
      },
    ];
  },
};
export default nextConfig;
