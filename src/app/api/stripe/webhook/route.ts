// ============================================================
// POST /api/stripe/webhook
//
// Handles Stripe webhook events to keep subscription state in
// Firestore in sync. This runs as a Next.js route handler
// rather than a Firebase Function because it keeps the codebase
// simpler and deploys on Vercel alongside the app.
//
// Handled events:
//   - checkout.session.completed  → link subscription to provider
//   - customer.subscription.created/updated/deleted → sync status
//   - invoice.payment_failed → mark subscription as past_due
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminDb } from "@/lib/firebase-admin";
import Stripe from "stripe";

// Disable body parsing — Stripe needs the raw body for signature verification
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error("Webhook signature verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const providerId = session.metadata?.providerId;
        if (providerId && session.subscription) {
          const subscription = await stripe.subscriptions.retrieve(
            session.subscription as string
          );
          await syncSubscription(providerId, subscription);
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const providerId = await findProviderByCustomer(
          subscription.customer as string
        );
        if (providerId) {
          await syncSubscription(providerId, subscription);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const providerId = await findProviderByCustomer(
          subscription.customer as string
        );
        if (providerId) {
          await adminDb.collection("providers").doc(providerId).update({
            subscriptionStatus: "canceled",
            published: false,
          });
          // Update subscription record
          const subSnap = await adminDb
            .collection("subscriptions")
            .where("providerId", "==", providerId)
            .limit(1)
            .get();
          if (!subSnap.empty) {
            await subSnap.docs[0].ref.update({ status: "canceled" });
          }
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;
        const providerId = await findProviderByCustomer(customerId);
        if (providerId) {
          await adminDb.collection("providers").doc(providerId).update({
            subscriptionStatus: "past_due",
            published: false, // Unpublish on payment failure
          });
        }
        break;
      }
    }
  } catch (err) {
    console.error("Webhook handler error:", err);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

// ---- Helpers ----

/** Sync a Stripe subscription to Firestore provider + subscriptions collection */
async function syncSubscription(
  providerId: string,
  subscription: Stripe.Subscription
) {
  const isActive =
    subscription.status === "active" || subscription.status === "trialing";

  // Update provider document
  await adminDb.collection("providers").doc(providerId).update({
    stripeSubscriptionId: subscription.id,
    subscriptionStatus: subscription.status,
    published: isActive,
  });

  // Upsert subscription record
  const subSnap = await adminDb
    .collection("subscriptions")
    .where("providerId", "==", providerId)
    .limit(1)
    .get();

  const subData = {
    providerId,
    stripeCustomerId: subscription.customer as string,
    stripeSubscriptionId: subscription.id,
    status: subscription.status,
    currentPeriodEnd: new Date((subscription as any).current_period_end * 1000),
  };

  if (subSnap.empty) {
    await adminDb.collection("subscriptions").add(subData);
  } else {
    await subSnap.docs[0].ref.update(subData);
  }
}

/** Find provider document by Stripe customer ID */
async function findProviderByCustomer(
  customerId: string
): Promise<string | null> {
  const snap = await adminDb
    .collection("providers")
    .where("stripeCustomerId", "==", customerId)
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0].id;
}
