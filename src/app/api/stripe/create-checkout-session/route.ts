import {
  getStripe,
  billingUrl,
  checkedPrice,
  integrationId,
} from "@/lib/stripe";
import { providerFor, route, RequestError } from "@/lib/api";
import { getAdminDb } from "@/lib/firebase-admin";
import { isPlan, limitFor } from "@/lib/plans";
import { randomUUID } from "node:crypto";

export const POST = route(async (req) => {
  const { ref, provider } = await providerFor(req);
  const { plan } = await req.json();
  if (!isPlan(plan)) throw new RequestError("Choose a valid plan.");
  const stripe = getStripe(),
    db = getAdminDb(),
    base = billingUrl();
  const price = await checkedPrice(plan);
  const limit = limitFor(plan);
  if (
    Number.isFinite(limit) &&
    (
      await db
        .collection("providerItems")
        .where("providerId", "==", ref.id)
        .limit(limit + 1)
        .get()
    ).size > limit
  )
    throw new RequestError("Choose a plan that fits your inventory.", 409);

  // Serialise different tabs and plan choices, and reuse or expire an open checkout.
  const lock = db.collection("billingLocks").doc(ref.id);
  const attempt = randomUUID();
  const previous = await db.runTransaction(async (tx) => {
    const doc = await tx.get(lock);
    if (doc.get("until") > Date.now())
      throw new RequestError(
        "Checkout is already opening. Try again shortly.",
        409,
      );
    tx.set(lock, { attempt, until: Date.now() + 120000 }, { merge: true });
    return doc.get("session") as string | undefined;
  });
  let sessionId = previous;
  try {
    let customer = provider.stripeCustomerId;
    if (!customer) {
      const created = await stripe.customers.create(
        { email: provider.contactEmail, metadata: { providerId: ref.id } },
        { idempotencyKey: "host-" + ref.id },
      );
      customer = created.id;
      await ref.update({ stripeCustomerId: customer });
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
        if (old.line_items?.data[0]?.price?.id === price && old.url)
          return { url: old.url };
        await stripe.checkout.sessions.expire(previous);
      }
    }
    const session = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        customer,
        client_reference_id: ref.id,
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
    await db.runTransaction(async (tx) => {
      if ((await tx.get(lock)).get("attempt") === attempt)
        tx.set(lock, { until: 0, session: sessionId || null });
    });
  }
});
