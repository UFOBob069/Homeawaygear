# HomeAwayGear — MVP

A subscription marketplace where travelers find **one local provider** who covers all the outdoor gear they need, and providers get a beautiful storefront with lead generation.

---

## Architecture Overview

### System Design

```
┌─────────────────────────────────────────────────┐
│                    Vercel                        │
│  ┌───────────────────────────────────────────┐   │
│  │         Next.js 14 (App Router)           │   │
│  │                                           │   │
│  │  Public Pages    Provider Dashboard       │   │
│  │  /, /search      /dashboard/*             │   │
│  │  /providers      /dashboard/onboarding    │   │
│  │  /p/[slug]       /dashboard/items         │   │
│  │                  /dashboard/leads          │   │
│  │  API Routes                               │   │
│  │  /api/stripe/create-checkout-session      │   │
│  │  /api/stripe/webhook                      │   │
│  └────────────┬──────────────┬───────────────┘   │
│               │              │                   │
└───────────────┼──────────────┼───────────────────┘
                │              │
        ┌───────▼───┐   ┌─────▼─────┐
        │  Firebase  │   │  Stripe   │
        │            │   │           │
        │ • Auth     │   │ Checkout  │
        │ • Firestore│   │ Webhooks  │
        │ • Storage  │   │ Subscript.│
        └────────────┘   └───────────┘
```

### Key Decisions

1. **Stripe webhooks in Next.js API routes** (not Firebase Functions): Keeps the codebase unified and deploys on Vercel. Firebase Functions would add a separate deployment target and cold-start latency.

2. **Client-side Firestore reads for search/storefront**: For MVP scale, direct Firestore queries from the client are sufficient. No server-side caching layer needed yet.

3. **Coverage score algorithm**: Weighted 80% category overlap + 10% bundle completeness + 10% inventory depth. Designed to surface the single best provider.

4. **No commission model**: Providers pay $49/mo flat. Revenue comes from subscriptions, not transaction fees. This simplifies payment flow (no split payments).

### Firestore Collections

| Collection | Purpose | Key fields |
|---|---|---|
| `providers` | Provider profiles | uid, slug, serviceArea, categories, published, subscriptionStatus |
| `providerItems` | Individual gear items | providerId, category, name, photos, dailyPrice, bundleTags |
| `leads` | Customer quote requests | providerId, customerEmail, requestedCategories, status |
| `subscriptions` | Stripe subscription mirror | providerId, stripeSubscriptionId, status, currentPeriodEnd |

---

## File Structure

```
src/
├── app/
│   ├── layout.tsx              # Root layout
│   ├── page.tsx                # Landing page
│   ├── login/page.tsx          # Auth: login
│   ├── signup/page.tsx         # Auth: signup
│   ├── search/page.tsx         # Search: destination + categories
│   ├── providers/page.tsx      # Search results + ranking
│   ├── p/[slug]/page.tsx       # Public provider storefront
│   ├── dashboard/
│   │   ├── layout.tsx          # Dashboard shell + sidebar
│   │   ├── page.tsx            # Overview + stats
│   │   ├── onboarding/page.tsx # 4-step onboarding wizard
│   │   ├── storefront/page.tsx # Edit profile
│   │   ├── items/page.tsx      # CRUD gear items
│   │   ├── leads/page.tsx      # Leads inbox
│   │   └── billing/page.tsx    # Subscription management
│   └── api/stripe/
│       ├── create-checkout-session/route.ts
│       └── webhook/route.ts
├── components/
│   ├── ui/                     # Button, Input, Textarea
│   └── layout/                 # Navbar, Footer
├── lib/
│   ├── firebase.ts             # Client SDK init
│   ├── firebase-admin.ts       # Admin SDK init (server-side)
│   ├── stripe.ts               # Stripe SDK init
│   ├── hooks.ts                # React hooks (useAuth, useProvider, etc.)
│   ├── matching.ts             # Coverage score / ranking algorithm
│   └── utils.ts                # Slugify, formatPrice, etc.
└── types/
    └── index.ts                # TypeScript types + CATEGORIES constant

firestore.rules                 # Firestore security rules
storage.rules                   # Storage security rules
scripts/seed.ts                 # Database seed script
```

---

## Setup Instructions

### 1. Firebase Project Setup

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. Enable **Authentication** → Sign-in methods → Email/Password + Google.
3. Enable **Cloud Firestore** → Start in production mode.
4. Enable **Storage** → Start in production mode.
5. Go to Project Settings → General → Add a Web app → Copy the config values.
6. Go to Project Settings → Service accounts → Generate a new private key (JSON).

### 2. Stripe Setup

1. Create a [Stripe account](https://dashboard.stripe.com/).
2. In Stripe Dashboard → Products → Create a product:
   - Name: "HomeAwayGear Provider Plan"
   - Price: $49.00/month (recurring)
   - Copy the **Price ID** (starts with `price_`).
3. Go to Developers → API Keys → Copy publishable and secret keys.
4. Go to Developers → Webhooks → Add endpoint:
   - URL: `https://your-domain.com/api/stripe/webhook`
   - Events to listen for:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_failed`
   - Copy the **Webhook signing secret** (starts with `whsec_`).

### 3. Environment Variables

Copy `.env.local.example` to `.env.local` and fill in all values:

```bash
cp .env.local.example .env.local
```

### 4. Deploy Firestore / Storage Rules

```bash
npm install -g firebase-tools
firebase login
firebase init  # Select Firestore + Storage, point to existing project
firebase deploy --only firestore:rules,storage
```

### 5. Seed Sample Data

```bash
npm install -D ts-node dotenv
npx ts-node --compiler-options '{"module":"commonjs"}' scripts/seed.ts
```

### 6. Local Development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

For local Stripe webhook testing:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Copy the webhook signing secret from the CLI output into your `.env.local`.

### 7. Deploy to Vercel

1. Push code to GitHub.
2. Import project in [Vercel](https://vercel.com/).
3. Add all environment variables from `.env.local` to Vercel project settings.
4. Deploy.
5. Update Stripe webhook URL to your Vercel domain.

---

## Matching Algorithm

The ranking system in `src/lib/matching.ts` optimizes for finding the **best single provider**:

| Component | Weight | Description |
|---|---|---|
| Category coverage | 0–80 pts | `(covered / requested) × 80` |
| Bundle bonus | 0–10 pts | Reward for items sharing bundle tags across requested categories |
| Variety bonus | 0–10 pts | Reward for having multiple items per covered category |

**Total: 0–100.** Providers are sorted descending. The top result gets a "Best Single Provider Match" banner.

---

## Subscription Gating

| Event | Action |
|---|---|
| `checkout.session.completed` | Set `published: true`, `subscriptionStatus: "active"` |
| `customer.subscription.updated` | Sync status; set `published: true` if active/trialing |
| `customer.subscription.deleted` | Set `published: false`, `subscriptionStatus: "canceled"` |
| `invoice.payment_failed` | Set `published: false`, `subscriptionStatus: "past_due"` |

Unpublished providers:
- Do NOT appear in search results
- Their `/p/[slug]` page shows "Temporarily unavailable"
- Can still log in and manage content

---

## End-to-End Test Checklist

### Customer Flow
- [ ] Landing page loads with categories and CTAs
- [ ] Search page: enter destination, select categories, click search
- [ ] Results page shows ranked providers with coverage scores
- [ ] "Best Single Provider Match" banner appears for top result
- [ ] Click "View Storefront" → provider page loads
- [ ] Provider page shows hero, about, categories, items, reviews placeholder
- [ ] "Request Quote" modal opens, submits, and shows success toast
- [ ] Lead appears in provider's leads inbox

### Provider Flow
- [ ] Sign up with email/password → redirected to onboarding
- [ ] Complete 4-step onboarding wizard → profile created
- [ ] Dashboard shows stats and "unpublished" status
- [ ] Navigate to Billing → click Subscribe → Stripe Checkout opens
- [ ] Complete payment → webhook fires → provider becomes published
- [ ] Dashboard shows "live" status
- [ ] Add items via Items page (create, edit, delete)
- [ ] Edit storefront profile (images, description, service area)
- [ ] View and manage leads (new → contacted → closed)
- [ ] Public storefront page shows all content

### Subscription Gating
- [ ] Unpublished provider does NOT appear in search results
- [ ] Unpublished provider's `/p/[slug]` shows "temporarily unavailable"
- [ ] Canceling subscription (via Stripe) → webhook unpublishes provider
- [ ] Failed payment → webhook unpublishes provider

### Auth
- [ ] Login with email/password
- [ ] Login with Google
- [ ] Sign out
- [ ] Unauthenticated user redirected from /dashboard to /login
- [ ] Provider can only edit their own data (Firestore rules)
