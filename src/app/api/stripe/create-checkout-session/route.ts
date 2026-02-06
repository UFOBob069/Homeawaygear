// ============================================================
// POST /api/stripe/create-checkout-session
//
// Creates a Stripe Checkout session for provider subscription.
// Expects { providerId } in the request body.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminDb } from "@/lib/firebase-admin";

export async function POST(req: NextRequest) {
  try {
    const { providerId } = await req.json();
    if (!providerId) {
      return NextResponse.json({ error: "Missing providerId" }, { status: 400 });
    }

    // Look up provider
    const provDoc = await adminDb.collection("providers").doc(providerId).get();
    if (!provDoc.exists) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    const provider = provDoc.data()!;

    // Reuse existing Stripe customer or create new one
    let customerId = provider.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: provider.contactEmail,
        metadata: { providerId, firebaseUid: provider.uid },
      });
      customerId = customer.id;
      await adminDb.collection("providers").doc(providerId).update({
        stripeCustomerId: customerId,
      });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: process.env.STRIPE_PRICE_ID!,
          quantity: 1,
        },
      ],
      success_url: `${appUrl}/dashboard?subscribed=true`,
      cancel_url: `${appUrl}/dashboard/billing`,
      metadata: { providerId },
    });

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    console.error("Checkout session error:", err);
    return NextResponse.json(
      { error: err.message || "Internal error" },
      { status: 500 }
    );
  }
}
