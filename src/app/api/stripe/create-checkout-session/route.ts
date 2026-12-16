import {
  getStripe,
  billingUrl,
  checkedPrice,
  integrationId,
} from "@/lib/stripe";
import { providerFor, route, RequestError } from "@/lib/api";
import { getAdminDb } from "@/lib/firebase-admin";
import { isPlan, limitFor } from "@/lib/plans";
import { sqlDB, usePostgres } from "@/lib/pg";
import { lockCheckout } from "@/lib/pg-billing";
import { randomUUID } from "node:crypto";
import { checkPublication } from "@/lib/launch";
import { checkoutReady } from "@/lib/billing-config.mjs";

export const POST = route(async (req) => {
  const { provider } = await providerFor(req);
  const { plan } = await req.json();
  if (!isPlan(plan)) throw new RequestError("Choose a valid plan.");
  if (!checkoutReady())
    throw new RequestError(
      "Paid publishing isn’t available yet. No payment was taken.",
      503,
    );
  if (usePostgres) checkPublication(provider);
  const stripe = getStripe(),
    db = usePostgres ? null : getAdminDb(),
    base = billingUrl();
  const price = await checkedPrice(plan);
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

  // Serialise different tabs and plan choices, and reuse or expire an open checkout.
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
    if (previous) {
      const old = await stripe.checkout.sessions.retrieve(previous, {
        expand: ["line_items"],
      });
      if (old.status === "open") {
        if (
          !!old.automatic_tax?.enabled === tax &&
          old.line_items?.data[0]?.price?.id === price &&
          old.url
        )
          return { url: old.url };
        await stripe.checkout.sessions.expire(previous);
      }
    }
    const session = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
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
