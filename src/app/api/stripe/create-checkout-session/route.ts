import {
  getStripe,
  billingUrl,
  checkedPrice,
  integrationId,
} from "@/lib/stripe";
import { providerFor, route, RequestError } from "@/lib/api";
import { getAdminDb } from "@/lib/firebase-admin";
import { z } from "zod";
import { version } from "@/lib/policies";
import { planIds, limitFor, promoDays, amount } from "@/lib/plans";
import { sqlDB, usePostgres } from "@/lib/pg";
import { lockCheckout } from "@/lib/pg-billing";
import { randomUUID } from "node:crypto";
import { checkPublication, validatePromo } from "@/lib/launch";
import { checkoutReady } from "@/lib/billing-config.mjs";

export const POST = route(async (req) => {
  const { provider } = await providerFor(req);
  const { plan, cadence, promo, trialConsent } = z
    .strictObject({
      plan: z.enum(planIds),
      cadence: z.enum(["month", "year"]).default("month"),
      promo: z.string().trim().min(1).max(80).optional(),
      trialConsent: z.literal(version).optional(),
    })
    .parse(await req.json());
  if (!!promo !== !!trialConsent || (promo && !usePostgres))
    throw new RequestError(
      "Apply the code and confirm the renewal terms before checkout.",
    );
  if (!checkoutReady(process.env, cadence === "year"))
    throw new RequestError(
      "Paid publishing isn’t available yet. No payment was taken.",
      503,
    );
  if (usePostgres) checkPublication(provider);
  const stripe = getStripe(),
    db = usePostgres ? null : getAdminDb(),
    base = billingUrl();
  const price = await checkedPrice(plan, cadence);
  const limit = limitFor(plan);
  if (
    db &&
    Number.isFinite(limit) &&
    (
      await db
        .collection("providerItems")
        .where("providerId", "==", provider.id)
        .limit(limit + 1)
        .get()
    ).size > limit
  )
    throw new RequestError("Choose a plan that fits your inventory.", 409);

  // Serialise different tabs and plan choices, and expire an open checkout.
  const lock = db?.collection("billingLocks").doc(provider.id);
  const attempt = randomUUID();
  const previous =
    !db || !lock
      ? await lockCheckout(provider.id, attempt, limit, !!provider.trialEnd)
      : await db.runTransaction(async (tx) => {
          const doc = await tx.get(lock);
          if (doc.get("until") > Date.now())
            throw new RequestError(
              "Checkout is already opening. Try again shortly.",
              409,
            );
          tx.set(
            lock,
            { attempt, until: Date.now() + 120000 },
            { merge: true },
          );
          return doc.get("session") as string | undefined;
        });
  const tax = process.env.STRIPE_AUTOMATIC_TAX === "true";
  let sessionId = previous;
  try {
    const offer = promo ? await validatePromo(provider.id, promo, true) : null;
    let customer = provider.stripeCustomerId;
    if (!customer) {
      const created = await stripe.customers.create(
        { email: provider.contactEmail, metadata: { providerId: provider.id } },
        { idempotencyKey: "host-" + provider.id },
      );
      customer = created.id;
      if (db)
        await db
          .collection("providers")
          .doc(provider.id)
          .update({ stripeCustomerId: customer });
      else
        await sqlDB()`update hag.hosts set customer=${customer} where id=${provider.id}`;
    }
    const subs = await stripe.subscriptions.list({
      customer,
      status: "all",
      limit: 100,
    });
    if (
      subs.data.some(
        (sub) => !["canceled", "incomplete_expired"].includes(sub.status),
      )
    )
      throw new RequestError(
        "Manage your existing subscription in Billing.",
        409,
      );
    if (offer && subs.data.some((s) => s.status !== "incomplete_expired"))
      throw new RequestError("This offer is for first-time subscribers.", 409);
    if (previous) {
      const old = await stripe.checkout.sessions.retrieve(previous);
      if (old.client_reference_id !== provider.id || old.customer !== customer)
        throw new RequestError(
          "Please contact support to check your billing account.",
          409,
        );
      if (old.status === "open")
        await stripe.checkout.sessions.expire(previous);
      if (
        old.status === "complete" &&
        (!subs.data.some(
          (s) =>
            s.id ===
            (typeof old.subscription === "string"
              ? old.subscription
              : old.subscription?.id),
        ) ||
          offer)
      )
        throw new RequestError(
          "Your last checkout is being confirmed. Refresh Billing shortly.",
          409,
        );
    }
    const session = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        payment_method_collection: "always",
        ...(offer
          ? {
              allowed_payment_method_types: ["card" as const],
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              subscription_data: {
                trial_period_days: promoDays,
                trial_settings: {
                  end_behavior: { missing_payment_method: "cancel" as const },
                },
                metadata: {
                  promo_hash: offer.hash,
                  agreement: version,
                  consented_at: new Date().toISOString(),
                  cadence,
                  plan,
                },
              },
              custom_text: {
                submit: {
                  message:
                    "$0 today. After 90 days your card will be charged $" +
                    amount(plan, cadence) +
                    " per " +
                    cadence +
                    " plus applicable tax until canceled. Cancel in HomeAwayGear Billing before the trial ends to avoid a charge.",
                },
              },
            }
          : {}),
        ...(tax
          ? {
              automatic_tax: { enabled: true },
              billing_address_collection: "required" as const,
              customer_update: { address: "auto" as const },
            }
          : {}),
        customer,
        client_reference_id: provider.id,
        line_items: [{ price, quantity: 1 }],
        integration_identifier: integrationId(),
        success_url: base + "?success=1",
        cancel_url: base + "?canceled=1",
      },
      { idempotencyKey: attempt },
    );
    sessionId = session.id;
    return { url: session.url };
  } finally {
    if (!db || !lock)
      await sqlDB()`update hag.checkout set expires=0,session_id=${sessionId || null} where host_id=${provider.id} and attempt=${attempt}`;
    else
      await db.runTransaction(async (tx) => {
        if ((await tx.get(lock)).get("attempt") === attempt)
          tx.set(lock, { until: 0, session: sessionId || null });
      });
  }
});
