import { flush } from "@/lib/mail";
import { sqlDB } from "@/lib/pg";
import { usePostgres } from "@/lib/pg";
import { handleSubscription } from "@/lib/pg-billing";
import type Stripe from "stripe";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { entitlement, getStripe, resourceId } from "@/lib/stripe";
import { getAdminDb } from "@/lib/firebase-admin";
import { markCatalogChanged } from "@/lib/catalog";

const risks = [
  "charge.dispute.created",
  "charge.refunded",
  "radar.early_fraud_warning.created",
];
async function subscriptionId(event: Stripe.Event) {
  const obj = event.data.object;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed": {
      const session = obj as Stripe.Checkout.Session;
      if (
        session.mode !== "subscription" ||
        (session.payment_status === "unpaid" &&
          event.type !== "checkout.session.async_payment_failed")
      )
        return;
      return resourceId(session.subscription);
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      return (obj as Stripe.Subscription).id;
    case "invoice.paid":
    case "invoice.payment_failed":
      return resourceId(
        (obj as Stripe.Invoice).parent?.subscription_details?.subscription,
      );
    case "charge.dispute.created":
    case "charge.refunded":
    case "radar.early_fraud_warning.created": {
      const stripe = getStripe();
      const charge =
        event.type === "charge.refunded"
          ? (obj as Stripe.Charge)
          : await stripe.charges.retrieve(
              resourceId((obj as Stripe.Dispute).charge)!,
            );
      const intent = resourceId(charge.payment_intent);
      if (!intent) return;
      const payments = await stripe.invoicePayments.list({
        payment: { type: "payment_intent", payment_intent: intent },
        expand: ["data.invoice"],
      });
      for (const payment of payments.data) {
        const inv = payment.invoice as Stripe.Invoice;
        const sub = resourceId(inv.parent?.subscription_details?.subscription);
        if (sub) return sub;
      }
    }
  }
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET,
    signature = req.headers.get("stripe-signature");
  if (!secret || !process.env.STRIPE_SECRET_KEY)
    return new Response(null, { status: 503 });
  if (!signature) return new Response(null, { status: 400 });
  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return new Response(null, { status: 400 });
  }
  try {
    const id = await subscriptionId(event);
    if (!id) return new Response(null, { status: 200 });
    const sub = await stripe.subscriptions.retrieve(id, {
      expand: ["latest_invoice"],
    });
    const customer = resourceId(sub.customer);
    if (!customer) return new Response(null, { status: 200 });
    if (usePostgres) {
      await handleSubscription(
        sub,
        customer,
        event,
        risks.includes(event.type),
      );
      const [owner] =
        await sqlDB()`select id from hag.hosts where customer=${customer}`;
      if (owner)
        await flush(owner.id).catch(() =>
          console.warn("Publication email deferred"),
        );
      return new Response(null, { status: 200 });
    }
    const db = getAdminDb(),
      mirror = db.collection("subscriptions").doc(id);
    const match = await db
      .collection("providers")
      .where("stripeCustomerId", "==", customer)
      .limit(1)
      .get();
    if (match.empty) return new Response(null, { status: 200 });
    const ref = match.docs[0].ref;
    if (risks.includes(event.type)) {
      // Queue a review for the operator, without cancelling on a partial refund or a warning.
      const review = db.collection("billingReviews").doc(event.id);
      await db.runTransaction(async (tx) => {
        if (!(await tx.get(review)).exists)
          tx.create(review, {
            providerId: ref.id,
            subscriptionId: id,
            event: event.type,
            status: "open",
            at: FieldValue.serverTimestamp(),
          });
      });
    } else {
      const access = entitlement(sub);
      await db.runTransaction(async (tx) => {
        const host = await tx.get(ref),
          last = await tx.get(mirror);
        if (
          host.get("stripeCustomerId") !== customer ||
          last.get("eventTime") > event.created
        )
          return;
        const current = host.get("stripeSubscriptionId");
        if (current && current !== id) {
          const currentSub = await tx.get(
            db.collection("subscriptions").doc(current),
          );
          if (
            (currentSub.get("created") || 0) >= sub.created ||
            ["canceled", "incomplete_expired"].includes(sub.status)
          )
            return;
        }
        tx.set(mirror, {
          stripeSubscriptionId: id,
          providerId: ref.id,
          stripeCustomerId: customer,
          created: sub.created,
          status: sub.status,
          plan: access.plan,
          eventTime: event.created,
          currentPeriodEnd: Timestamp.fromMillis(
            sub.items.data[0].current_period_end * 1000,
          ),
        });
        tx.update(ref, {
          ...access,
          stripeSubscriptionId: id,
          subscriptionStatus: sub.status,
          updatedAt: FieldValue.serverTimestamp(),
        });
        markCatalogChanged(tx);
      });
    }
    return new Response(null, { status: 200 });
  } catch {
    console.error("Stripe event retry requested", event.id);
    return new Response(null, { status: 500 });
  }
}
