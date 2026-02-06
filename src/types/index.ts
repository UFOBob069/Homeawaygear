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
  | "incomplete";

/** Lead lifecycle */
export type LeadStatus = "new" | "contacted" | "closed";

/** All gear categories available on the platform */
export const CATEGORIES = [
  "Camping & Tents",
  "Beach & Water Sports",
  "Skiing & Snowboarding",
  "Hiking & Backpacking",
  "Cycling",
  "Baby & Kids Gear",
  "Photography & Drones",
  "Fishing",
  "Golf",
  "Coolers & Outdoor Cooking",
  "Paddleboarding & Kayaking",
  "RV & Car Camping",
] as const;

export type Category = (typeof CATEGORIES)[number];

// ---- Firestore document shapes ----

export interface Provider {
  id: string;
  uid: string; // Firebase Auth uid — owner
  businessName: string;
  slug: string;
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
  deliveryNotes: string;
  contactEmail: string;
  contactPhone?: string;
  pricingStyle: string; // e.g. "daily", "weekly", "custom quote"
  published: boolean; // true only when subscription active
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
  dailyPrice?: number; // optional for MVP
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
