// Shared by the Next build and server routes. Only the readiness flag goes to the browser.
/** @param {Record<string, string | undefined>} env */
export function checkoutReady(env = process.env, annual = false) {
  const key = env.STRIPE_SECRET_KEY || "";
  const live = /^[sr]k_live_/.test(key);
  if (live) {
    if (env.STRIPE_AUTOMATIC_TAX !== "true") return false;
  } else if (env.VERCEL_ENV === "production" || !/^[sr]k_test_/.test(key)) {
    return false;
  }

  const prices = [
    env.STRIPE_PRICE_STARTER,
    env.STRIPE_PRICE_PLUS,
    env.STRIPE_PRICE_UNLIMITED,
    ...(annual
      ? [
          env.STRIPE_PRICE_STARTER_ANNUAL,
          env.STRIPE_PRICE_PLUS_ANNUAL,
          env.STRIPE_PRICE_UNLIMITED_ANNUAL,
        ]
      : []),
  ];
  return (
    !!env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_") &&
    prices.every((id) => id?.startsWith("price_")) &&
    new Set(prices).size === prices.length
  );
}
