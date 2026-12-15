# HomeAwayGear

HomeAwayGear is a directory for travelers. Search gear by destination, browse neighborhood map pins, save favorites and contact a host. Hosts arrange rentals, payment, deposits, pickup and delivery independently. Only host listing subscriptions go through Stripe.

## Develop

Use Node 24.12 or newer in the Node 24 release line. Run `npm ci`, `npm run dev` and visit http://localhost:3000. The public directory works with labeled sample gear without credentials. Run `npm test`, `npm run lint` and `npm run build` before deploying.

For local host testing, run `firebase emulators:start --only auth,firestore,storage --project demo-homeawaygear` and put the following in a gitignored .env.local. Restart Next.js after changes.

```
NEXT_PUBLIC_EMULATORS=true
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-homeawaygear
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-homeawaygear.appspot.com
FIREBASE_ADMIN_PROJECT_ID=demo-homeawaygear
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Production

The Next.js App Router runs on Vercel. Firebase Authentication uses email and password, including reset by email. Google sign-in is optional. Deploy the rules and auth config with `firebase deploy --only firestore:rules,auth --project YOUR_PROJECT`. Use the web config values in .env.local.example as production environment variables. No emulator variables belong in production.

The HomeAwayGear Vercel production project uses Google Workload Identity Federation with the server service account, limited to Firestore data access. The issuer, project and audience are deployment-specific. Other deployments must configure their own server credentials. Never commit private keys. The sample gallery appears while there is no published inventory. Sample listings have no contact details and are never seeded into Firestore. Sample images and illustration prompts are in [artwork notes](docs/artwork.md).

The homepage checks the revision of `directory/public` and reuses a snapshot of public fields on a warm server for up to one minute. Published profile edits, inventory changes and Stripe subscription updates write that revision in the same transaction. Direct storefront and inquiry requests read fresh data. Search currently filters in memory. Hosts can set a map pin directly or send a ZIP to Zippopotam.us. The map uses Leaflet and OpenStreetMap tiles with attribution. Move to a dedicated tile provider before high traffic. One date range can be blocked per listing. Travelers confirm actual availability and price directly with the host.

Photo uploads are compressed to WebP and stored as separate Firestore documents with unguessable public URLs. Review database usage and remove orphaned photos periodically. If migrating to Cloud Storage, provision a bucket, deploy storage.rules and set NEXT_PUBLIC_PHOTO_STORE=storage. Inquiry emails are public contact addresses. The inquiry form writes to a host-only inbox. Replies use the host's email client.

## Activate Stripe Billing

Use separate Stripe sandboxes for development and CI. For each environment set up three products, one price per product, USD recurring monthly. Map the Stripe price IDs to STRIPE_PRICE_STARTER ($5 for 5 types), STRIPE_PRICE_PLUS ($10 for 15 types), STRIPE_PRICE_UNLIMITED ($20). Each listing counts once regardless of quantity. The oldest listings within the current plan stay public after a downgrade. Hosts can edit or delete the rest. Unsubscribed hosts can draft five types.

Use a restricted server key as STRIPE_SECRET_KEY with the minimum necessary access to read prices, subscriptions, invoice payments and charges, and manage customers, Checkout sessions and customer portal sessions. Store the key and STRIPE_WEBHOOK_SECRET in Vercel as production-only secrets. Configure the billing portal to allow switching among those three products, updating payment methods and canceling at period end. Set STRIPE_PORTAL_CONFIG to its ID. Set NEXT_PUBLIC_APP_URL to https://www.homeawaygear.com. Redeploy after updating secrets. Review product tax codes, price tax behavior, applicable registrations and [Stripe Tax](https://docs.stripe.com/billing/taxes/collect-taxes) before accepting live payments. Automatic tax is off.

Register a snapshot webhook at https://www.homeawaygear.com/api/stripe/webhook with version 2026-11-18.endive. Subscribe to the following events.

- checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed
- customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, customer.subscription.paused, customer.subscription.resumed
- invoice.paid, invoice.payment_failed
- charge.refunded, charge.dispute.created, radar.early_fraud_warning.created

Local testing uses `stripe listen --all-snapshot --forward-to http://localhost:3000/api/stripe/webhook` and its own signing secret. Verify publication after payment, direct inquiry receipt, an upgrade, a failed renewal and cancellation. Signed webhooks refresh the latest subscription state. The return URL never activates a storefront. Inspect the server-only billingReviews collection for refunds and risk events. These require operator review. No funds are collected from travelers.
