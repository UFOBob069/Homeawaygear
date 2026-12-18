# HomeAwayGear

HomeAwayGear is a directory for travelers. Search gear by destination, browse neighborhood map pins, save favorites and contact a host. Hosts arrange rentals, payment, deposits, pickup and delivery independently. Only host listing subscriptions go through Stripe.

## Speak to me

Tap **Speak to me** under the regular search, then say or type “Two beach chairs in San Diego this weekend.” Review the filters, edit anything that needs changing and select **Find gear**. Dates use the traveler’s local calendar. The directory filters out host blackout dates, and the host confirms availability.

The English Wink NLP model and Chrono date parser load in the browser when the dialog opens. No AI service key is required. The browser handles speech recognition and may process audio remotely. HomeAwayGear does not store recordings. Typing and the regular search work without microphone access.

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

Production uses Supabase Postgres for listings, profiles, photos, inquiries and subscription state. Firebase Authentication continues to issue the tokens verified by the Next.js server. The original Firestore data path remains available for isolated development and rollback. The sample gallery appears while there is no published inventory. Sample listings have no contact details and are never seeded into the database. Sample images and illustration prompts are in [artwork notes](docs/artwork.md).

## Directory database

On a fresh project, provision a dedicated PostgreSQL login named `hag_runtime` with a strong unique password and no superuser, create-role or create-database rights. As the project database owner, apply the [directory migration](supabase/migrations/202612140001_directory.sql) followed by the [supplier migration](supabase/migrations/202612150002_launch.sql) and [recruitment migration](supabase/migrations/202612160001_recruitment.sql). The private `hag` schema is used only by Next.js. Keep it out of the exposed Data API schemas. Check that all tables have row-level security and only the server role has a data policy. For an existing directory, review existing suppliers before deploying. Publication requires a matching confirmed contact address and agreement record in `hag.members`.

### Supplier operations

- Set the server-only `HAG_ADMINS` to a comma-separated list of verified Firebase login emails. Sign into `/admin` with one of these accounts. Sign out and reauthenticate after 12 hours. Configure Firebase authorized domains and the Google provider before enabling `NEXT_PUBLIC_GOOGLE_LOGIN=true`.
- Check Requests for support, reports and privacy requests. In Admin → Promo codes, enter the new supplier’s email. All valid codes, including previously issued codes, cover every plan that fits the supplier’s inventory. Copy the private link or code immediately and share it with that supplier. Only the hash persists on the server. Codes expire in 30 days and may be revoked before checkout begins. The account and verified inquiry emails must match. Applying a code grants no access. The supplier chooses Starter, Plus or Unlimited, selects monthly or annual billing and confirms the renewal amount. Stripe Checkout requires a card and creates a 90-day trial. Webhooks control publication. The daily mail task sends a reminder about a week before the first payment. Older card-free periods keep their original expiration.
- Suspending a storefront hides it but leaves Stripe billing unchanged. Hosts can set their public name, website and photo under Edit storefront. Units are totals, not live inventory. A sold-out flag hides an item from general searches. An annual month selection and one blocked range control date searches. Hosts confirm final availability with travelers.
- **Compose email** at `/admin#compose` uses the same verified owner access, Resend sender and reply address as Recruitment. Each note goes to one recipient after a signed, 30-minute preview and explicit permission confirmation. It never issues an invite or a code. The existing private `hag.moderation` log records the recipient, owner, time and submission state without the subject or message. A note unsubscribe suppresses future direct notes and recruitment invitations. No database migration is needed.
- For Recruitment set private server variables HAG_RECRUITING_ADDRESS (valid business mailing address) and HAG_INVITE_SECRET (a stable, randomly generated secret with at least 32 bytes of entropy). Use the sending key in RESEND_API_KEY for the verified notify.homeawaygear.com domain. Invitations come from David at HomeAwayGear <david@notify.homeawaygear.com> and replies go to david@homeawaygear.com. Traveler inquiries and account messages still use INQUIRY_FROM. The server derives a code from the secret and invitation ID for repeatable previews. Rotating the secret invalidates unsent drafts and pending follow-ups. Revoke those codes before replacing them.
- The Recruitment preview includes desktop, mobile and plain-text views. Keep both templates in `src/emails/` in sync with pricing and the PNGs in `public/email/`. The sender, recipient and private links are set on the server. To send another copy to a consenting contact, use **Resend invite** and confirm the preview. The same tracking link and single-use code expire on the original date, 30 days after issue. The 90-day trial starts at checkout. A retry of an uncertain delivery reuses its original delivery key.
- Share /invite or record an explicit request under Admin → Recruitment. A CSV with business,email,contact,city headers adds prospects only. Record opt-in, review each personalized email and click Send. Never import a cold list for mailing. Check Resend for bounces and ambiguous deliveries before retrying and stop emails for any recipient who asks. The personal reminder date is internal. New invitations default to two optional follow-up emails. The daily 13:00 UTC run uses days 10 and 20 after the first accepted send, calculated by Central calendar date. A resend keeps both dates. Previously sent invitations are not enrolled. Check each contact or Delivery for scheduled, accepted, canceled and uncertain deliveries. Check Resend before following up on uncertain submissions.
- The latest invitation for each address shows Resend acceptance, matching account signup via its link, code use and active paid status. Signups in a different browser without the link are not attributed to that email. The public unsubscribe form supports a confirmation step on GET and one-click POST suppression. Opt-outs cannot be undone through imports or the request form.
- Set a random server-only `CRON_SECRET` for Vercel's daily job at `/api/launch/cron`. Verify Resend configuration before onboarding. Check Delivery for pending or failed mail and retry there. Sent means accepted by the email provider. The dashboard retains inquiries independently.
- Set `NEXT_PUBLIC_GA_ID` to the production GA4 web measurement ID and disable enhanced measurement. In Tag Manager, configure the destination tag with `send_page_view`, `allow_google_signals` and `allow_ad_personalization_signals` all set to false. The site sends its own page views. Verify one page view per visit after tag changes. Use non-personal campaign labels only. Analytics loads after opt-in. Activity counts include repeated events. The subscription event relies on the buyer returning to the site, so use Stripe for actual billing totals.

Set `HAG_DATABASE_URL` to that server login's transaction pooler URI as a sensitive production variable, with the correct project reference and port 6543. This variable must be present at both build time and runtime. Redeploy, verify `/api/status` and sign up with a private test account. SQL connections use the public Supabase CA roots and disable prepared statements for the transaction pooler. Local testing supports a loopback Postgres URL with the Firebase Auth emulator. With the schema in place locally, set HAG_TEST_DB=true and point HAG_DATABASE_URL to the local database for the additional PostgreSQL integration test in npm test. Do not connect emulators to a live database.

The initial production cutover had no existing Firestore inventory. Changing databases after hosts have signed up requires data migration before switching. Removing the connection variable selects the old Firestore backend and does not copy data. The fallback on this Vercel project uses Google Workload Identity Federation. Other deployments need their own credentials.

A ZIP or city search can load matching inventory at `/api/gear?where=Orlando%2C%20FL`. The initial browse page loads all public items. The map uses Leaflet and OpenStreetMap. The optional near-me filter computes distance in the browser. Hosts can set a map pin directly or send a ZIP to Zippopotam.us. One date range can be blocked per listing. Travelers confirm availability directly with the host.

Photos are compressed to WebP and stored separately as binary data in the active database. Photo links use random IDs and are publicly readable by URL. Monitor storage and remove orphaned images periodically. Consider dedicated object storage before a high-volume rollout.

## Inquiry delivery

The public site projects an allowlist of host fields without email or phone. Inquiries are saved first to a private host inbox. For optional email notifications, verify a dedicated sending domain in Resend, then set `RESEND_API_KEY` and `INQUIRY_FROM` on Vercel and redeploy. The sender must belong to the verified domain. The recipient comes from the stored host profile. Reply-To is the traveler. The host's personal reply reveals their own address to that traveler. A delivery error leaves the message available in the dashboard. No SMTP account is required for the dashboard.

## Activate Stripe Billing

For live products created in the Dashboard, first verify that Payments and Payouts are both active in the intended account’s **Business → Account status**. Pass its account ID and all three product IDs from that same Dashboard. A restricted billing key may lack access to account details. In that case the helper scopes its API calls to the given Stripe account and verifies all three products before writing the portal or webhook. It never requests extra account privileges.

Use standard Stripe Billing with hosted Checkout and Stripe Tax. The public billing flag, status endpoint and checkout route require three distinct price IDs and a webhook signing secret. Live checkout also requires `STRIPE_AUTOMATIC_TAX=true`. Vercel production rejects sandbox keys. Each new live checkout checks that the selected price is active, on the requested interval, in USD, tax-exclusive and matches the advertised amount. Existing subscribers can still open their portal if new checkout is unavailable.

In an existing Dashboard sandbox with manually created plans, use those price IDs and the saved portal configuration ID directly. If the plans have been copied to live mode, pass their approved product IDs in the fourth argument to `prepareLiveBilling` as `{ products: { starter, plus, unlimited } }`. This reuses the products only if the name, tax code and single active price for each plan match the listing terms. Without IDs the helpers manage a separate catalog by lookup key. Configure immediate plan changes with prorated amounts on the next invoice, no quantity changes, and cancellations at period end.

The provisioning helpers in [stripe-catalog.ts](scripts/stripe-catalog.ts) use operator credentials separately from the app's runtime credentials. Import them with tsx in a trusted setup process. Pass a test credential and a Stripe product tax code to `prepareSandbox`. The application sandbox uses the Platform Fee category for testing. Confirm the classification for live fees before continuing. Repeating sandbox setup reuses the price lookup keys and the dedicated portal configuration.

For a new production account, `prepareLiveBilling` takes a live operator credential, the confirmed Stripe account ID and the reviewed product tax code. It checks that the intended account can charge and receive payouts, that Stripe Tax is active, and that no webhook already exists for this URL. By default it also requires at least one active tax registration. If the owner confirms there are no registrations and approves launch with zero tax, pass `registrationPolicy: "none-confirmed"` alongside the product IDs. This setting fails if Stripe reports any active registration. Stripe will collect no tax until applicable registrations are added. Review jurisdiction coverage separately. It provisions tax-exclusive monthly and annual prices, the portal and the webhook. Store the returned webhook secret immediately as a sensitive variable, never log the result, and use a separate restricted credential at runtime. No registration, payout, customer charge or deployment is performed by these helpers.

Use separate Stripe sandboxes for development and CI. For each environment set up three products, two prices per product, USD recurring monthly and annually. Map the Stripe price IDs to STRIPE_PRICE_STARTER ($5 for 5 types), STRIPE_PRICE_PLUS ($10 for 15 types), STRIPE_PRICE_UNLIMITED ($20). Add the matching _ANNUAL variables for $50, $100 and $200 respectively. Annual checkout requires six distinct prices. Include both intervals for each product in the Stripe customer portal if you want self-service switches between them. Each listing counts once regardless of quantity. The oldest listings within the current plan stay public after a downgrade. Hosts can edit or delete the rest. Unsubscribed hosts can draft five types.

Use a restricted server key as STRIPE_SECRET_KEY with the minimum necessary access to read prices, subscriptions, invoice payments and charges, and manage customers, Checkout sessions and customer portal sessions. Store the key and STRIPE_WEBHOOK_SECRET in Vercel as production-only secrets. Configure the billing portal to allow switching among those three products, updating payment methods and canceling at period end. Set STRIPE_PORTAL_CONFIG to its ID. Set NEXT_PUBLIC_APP_URL to https://www.homeawaygear.com. Redeploy after updating secrets. Review product tax codes, price tax behavior, applicable registrations and [Stripe Tax](https://docs.stripe.com/billing/taxes/collect-taxes) before accepting live payments. For new subscriptions, set STRIPE_AUTOMATIC_TAX=true after verifying the account’s address, tax settings, active registrations and price behavior. Checkout collects the billing address. Tax-exclusive prices may increase signup and renewal totals where applicable. Existing subscriptions require independent review. This only applies to host fees.

Register a snapshot webhook at https://www.homeawaygear.com/api/stripe/webhook with version 2026-11-18.endive. Subscribe to the following events.

- checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed
- customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, customer.subscription.paused, customer.subscription.resumed
- invoice.paid, invoice.payment_failed
- charge.refunded, charge.dispute.created, radar.early_fraud_warning.created

Local testing uses `stripe listen --all-snapshot --forward-to http://localhost:3000/api/stripe/webhook` and its own signing secret. Verify publication after payment, direct inquiry receipt, an upgrade, a failed renewal and cancellation. Signed webhooks refresh the latest subscription state. The return URL never activates a storefront. Inspect the server-only billingReviews collection for refunds and risk events. These require operator review. No funds are collected from travelers.
