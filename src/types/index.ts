// ============================================================
// HomeAwayGear — Core type definitions
// ============================================================

import { Timestamp } from "firebase/firestore";

/** Provider subscription status — drives visibility gating */
export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "incomplete"
  | "incomplete_expired"
  | "paused";

/** Lead lifecycle */
export type LeadStatus = "new" | "contacted" | "closed";

export const CATEGORIES = [
  "Baby & kids",
  "Beach",
  "Water sports",
  "Camping",
  "Bikes",
  "Winter sports",
  "Mobility",
  "Outdoors",
  "Home",
  "Photography",
  "Events",
] as const;

export type Category = (typeof CATEGORIES)[number];

// ---- Firestore document shapes ----

export interface Provider {
  id: string;
  uid: string; // Firebase Auth uid — owner
  businessName: string;
  slug: string;
  website?: string;
  logo?: string; // Storage URL
  heroImage?: string; // Storage URL
  description: string;
  serviceArea: {
    city: string;
    state: string;
    zipCodes: string[]; // list of zips they serve
    radiusMiles: number;
  };
  categories: Category[];
  plan?: import("@/lib/plans").Plan | null;
  handoff?: import("@/lib/directory").Handoff;
  pickupHours?: string;
  deliveryHours?: string;
  coordinates?: import("@/lib/directory").LocationPin;
  deliveryNotes: string;
  contactEmail: string;
  contactPhone?: string;
  pricingStyle: string; // e.g. "daily", "weekly", "custom quote"
  published: boolean;
  verified?: boolean;
  paused?: boolean;
  trialEnd?: string;
  billing?: {
    cadence: "month" | "year";
    trialUntil: number | null;
    periodEnd: number;
    cancelAtEnd: boolean;
  };
  paid?: boolean;
  updates?: boolean;
  agreement?: string;
  subscriptionStatus: SubscriptionStatus | null;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  onboardingComplete: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ProviderItem {
  id: string;
  providerId: string;
  category: Category;
  name: string;
  description: string;
  photos: string[]; // Storage URLs
  quantity?: number;
  soldOut?: boolean;
  season?: number[];
  blockedFrom?: string;
  blockedTo?: string;
  dailyPrice?: number | null; // optional for MVP
  specs?: import("@/lib/specs").Specs;
  bundleTags: string[]; // e.g. ["beach-day", "family-camping"]
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Lead {
  id: string;
  providerId: string;
  customerName: string;
  customerEmail: string;
  destination: string;
  dates?: string;
  requestedCategories: Category[];
  message: string;
  status: LeadStatus;
  createdAt: Timestamp;
}

export interface Subscription {
  id: string;
  providerId: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  status: SubscriptionStatus;
  currentPeriodEnd: Timestamp;
}

// ---- Search / matching ----

export interface SearchParams {
  destination: string;
  categories: Category[];
  dates?: string;
}

export interface ProviderMatch {
  provider: Provider;
  items: ProviderItem[];
  coverageScore: number; // 0-100
  coveredCategories: Category[];
  missingCategories: Category[];
  totalItems: number;
}
