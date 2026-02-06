// ============================================================
// Seed script — populates Firestore with sample providers and items
//
// Usage:
//   npx ts-node --compiler-options '{"module":"commonjs"}' scripts/seed.ts
//
// Requires FIREBASE_ADMIN_* env vars to be set (or .env.local loaded).
// ============================================================

import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  }),
});

const db = getFirestore();

const SAMPLE_PROVIDERS = [
  {
    uid: "seed-user-1",
    businessName: "Tahoe Adventure Rentals",
    slug: "tahoe-adventure-rentals",
    logo: "",
    heroImage: "",
    description:
      "Premier outdoor gear rental in the Lake Tahoe area. We deliver camping, skiing, hiking, and water sports equipment directly to your cabin or hotel. Family-run since 2018.",
    serviceArea: {
      city: "Lake Tahoe",
      state: "CA",
      zipCodes: ["96150", "96151", "96152", "96155", "96158"],
      radiusMiles: 30,
    },
    categories: [
      "Camping & Tents",
      "Skiing & Snowboarding",
      "Hiking & Backpacking",
      "Paddleboarding & Kayaking",
      "Coolers & Outdoor Cooking",
    ],
    deliveryNotes: "Free delivery within 15 miles of South Lake Tahoe. Setup included for camping gear. Same-day delivery available.",
    contactEmail: "hello@tahoeadventure.example.com",
    contactPhone: "(530) 555-0101",
    pricingStyle: "daily",
    published: true,
    subscriptionStatus: "active",
    onboardingComplete: true,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  },
  {
    uid: "seed-user-2",
    businessName: "Outer Banks Beach Gear Co.",
    slug: "outer-banks-beach-gear",
    logo: "",
    heroImage: "",
    description:
      "Everything you need for a perfect beach vacation in the Outer Banks. Beach chairs, umbrellas, surfboards, kayaks, fishing gear, and kids equipment — all delivered to your rental house.",
    serviceArea: {
      city: "Outer Banks",
      state: "NC",
      zipCodes: ["27948", "27949", "27954", "27959"],
      radiusMiles: 40,
    },
    categories: [
      "Beach & Water Sports",
      "Fishing",
      "Baby & Kids Gear",
      "Paddleboarding & Kayaking",
      "Coolers & Outdoor Cooking",
      "Photography & Drones",
    ],
    deliveryNotes: "Delivery to any OBX rental home from Corolla to Hatteras. We set up beach gear at your closest beach access.",
    contactEmail: "rent@obxbeachgear.example.com",
    contactPhone: "(252) 555-0202",
    pricingStyle: "weekly",
    published: true,
    subscriptionStatus: "active",
    onboardingComplete: true,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  },
  {
    uid: "seed-user-3",
    businessName: "Colorado Mountain Outfitters",
    slug: "colorado-mountain-outfitters",
    logo: "",
    heroImage: "",
    description:
      "Full-service mountain gear rental in the Breckenridge/Vail corridor. Ski, hike, bike, camp — we have it all. Package deals for families.",
    serviceArea: {
      city: "Breckenridge",
      state: "CO",
      zipCodes: ["80424", "80435", "81657", "81620"],
      radiusMiles: 35,
    },
    categories: [
      "Skiing & Snowboarding",
      "Hiking & Backpacking",
      "Cycling",
      "Camping & Tents",
      "Photography & Drones",
      "Baby & Kids Gear",
    ],
    deliveryNotes: "Free delivery to any lodging in Summit County and Vail. Ski boot fitting service available at your condo.",
    contactEmail: "info@comtnoutfitters.example.com",
    pricingStyle: "daily",
    published: true,
    subscriptionStatus: "active",
    onboardingComplete: true,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  },
];

const SAMPLE_ITEMS_BY_PROVIDER: Record<string, Array<{
  category: string;
  name: string;
  description: string;
  dailyPrice: number;
  bundleTags: string[];
}>> = {
  "tahoe-adventure-rentals": [
    { category: "Camping & Tents", name: "4-Person Dome Tent", description: "REI Co-op Half Dome 4. Easy setup, waterproof, includes footprint.", dailyPrice: 35, bundleTags: ["family-camping"] },
    { category: "Camping & Tents", name: "Sleeping Bag (30°F)", description: "Mummy-style, synthetic fill. Packs down small.", dailyPrice: 12, bundleTags: ["family-camping"] },
    { category: "Camping & Tents", name: "Sleeping Pad", description: "Self-inflating foam pad with R-value 4.5.", dailyPrice: 8, bundleTags: ["family-camping"] },
    { category: "Skiing & Snowboarding", name: "Adult Ski Package", description: "Skis, boots, poles. Fitted to your size on delivery.", dailyPrice: 45, bundleTags: ["ski-trip"] },
    { category: "Skiing & Snowboarding", name: "Snowboard Package", description: "Board + boots. Multiple sizes available.", dailyPrice: 40, bundleTags: ["ski-trip"] },
    { category: "Hiking & Backpacking", name: "Daypack (30L)", description: "Osprey Daylite Plus. Hydration compatible.", dailyPrice: 8, bundleTags: ["hiking"] },
    { category: "Hiking & Backpacking", name: "Trekking Poles (pair)", description: "Black Diamond Distance Carbon Z.", dailyPrice: 6, bundleTags: ["hiking"] },
    { category: "Paddleboarding & Kayaking", name: "Inflatable SUP", description: "11' all-around board with paddle, pump, and leash.", dailyPrice: 40, bundleTags: ["water-fun"] },
    { category: "Paddleboarding & Kayaking", name: "Tandem Kayak", description: "Sit-on-top tandem with paddles and PFDs.", dailyPrice: 55, bundleTags: ["water-fun"] },
    { category: "Coolers & Outdoor Cooking", name: "65-Qt Cooler", description: "YETI Tundra 65. Keeps ice for days.", dailyPrice: 15, bundleTags: ["family-camping", "water-fun"] },
  ],
  "outer-banks-beach-gear": [
    { category: "Beach & Water Sports", name: "Beach Chair Set (4)", description: "Tommy Bahama backpack chairs with shade canopy.", dailyPrice: 20, bundleTags: ["beach-day"] },
    { category: "Beach & Water Sports", name: "Beach Umbrella", description: "7.5' wind-resistant umbrella with sand anchor.", dailyPrice: 8, bundleTags: ["beach-day"] },
    { category: "Beach & Water Sports", name: "Surfboard (Soft Top)", description: "8' Wavestorm — perfect for beginners.", dailyPrice: 25, bundleTags: ["water-fun"] },
    { category: "Beach & Water Sports", name: "Boogie Board Set (2)", description: "Premium bodyboards with leashes.", dailyPrice: 12, bundleTags: ["beach-day", "kids"] },
    { category: "Fishing", name: "Surf Fishing Kit", description: "12' surf rod, spinning reel, tackle box, sand spike.", dailyPrice: 30, bundleTags: ["fishing"] },
    { category: "Baby & Kids Gear", name: "Beach Wagon", description: "Collapsible all-terrain wagon for hauling gear to the beach.", dailyPrice: 15, bundleTags: ["beach-day", "kids"] },
    { category: "Baby & Kids Gear", name: "Kids Pop-Up Shade Tent", description: "UV50+ sun shelter. Sets up in seconds.", dailyPrice: 10, bundleTags: ["beach-day", "kids"] },
    { category: "Paddleboarding & Kayaking", name: "Single Kayak", description: "Sit-on-top kayak with paddle and life vest.", dailyPrice: 35, bundleTags: ["water-fun"] },
    { category: "Coolers & Outdoor Cooking", name: "Beach Cooler Cart", description: "Rolling cooler with all-terrain wheels. Holds 60 cans.", dailyPrice: 12, bundleTags: ["beach-day"] },
    { category: "Photography & Drones", name: "GoPro Hero Package", description: "GoPro with waterproof case, mounts, and extra batteries.", dailyPrice: 25, bundleTags: ["water-fun"] },
  ],
  "colorado-mountain-outfitters": [
    { category: "Skiing & Snowboarding", name: "Expert Ski Package", description: "High-performance skis, custom boot fitting, poles.", dailyPrice: 65, bundleTags: ["ski-trip"] },
    { category: "Skiing & Snowboarding", name: "Kids Ski Package", description: "Youth skis, boots, poles. Ages 5-12.", dailyPrice: 30, bundleTags: ["ski-trip", "kids"] },
    { category: "Skiing & Snowboarding", name: "Ski Helmet", description: "Smith Vantage MIPS. Multiple sizes.", dailyPrice: 10, bundleTags: ["ski-trip"] },
    { category: "Hiking & Backpacking", name: "Backpacking Pack (60L)", description: "Osprey Atmos AG 65. Fully adjustable.", dailyPrice: 18, bundleTags: ["backpacking"] },
    { category: "Hiking & Backpacking", name: "Water Filter", description: "Sawyer Squeeze system with 3 bags.", dailyPrice: 5, bundleTags: ["backpacking"] },
    { category: "Cycling", name: "Mountain Bike", description: "Full-suspension trail bike. S/M/L/XL available.", dailyPrice: 55, bundleTags: ["biking"] },
    { category: "Cycling", name: "E-Bike", description: "Pedal-assist mountain e-bike. Great for casual riders.", dailyPrice: 70, bundleTags: ["biking"] },
    { category: "Camping & Tents", name: "2-Person Ultralight Tent", description: "Big Agnes Copper Spur. Under 3 lbs.", dailyPrice: 30, bundleTags: ["backpacking"] },
    { category: "Photography & Drones", name: "DJI Mini Drone", description: "DJI Mini 3 Pro with extra batteries. 4K video.", dailyPrice: 45, bundleTags: [] },
    { category: "Baby & Kids Gear", name: "Child Carrier Backpack", description: "Deuter Kid Comfort. For toddlers up to 48 lbs.", dailyPrice: 15, bundleTags: ["kids", "hiking"] },
  ],
};

async function seed() {
  console.log("Seeding database...");

  for (const provData of SAMPLE_PROVIDERS) {
    // Create provider
    const provRef = await db.collection("providers").add(provData);
    console.log(`Created provider: ${provData.businessName} (${provRef.id})`);

    // Create items
    const itemsList = SAMPLE_ITEMS_BY_PROVIDER[provData.slug] || [];
    for (const item of itemsList) {
      await db.collection("providerItems").add({
        providerId: provRef.id,
        category: item.category,
        name: item.name,
        description: item.description,
        photos: [],
        dailyPrice: item.dailyPrice,
        bundleTags: item.bundleTags,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    }
    console.log(`  → Created ${itemsList.length} items`);
  }

  // Create a sample lead
  const firstProvider = (await db.collection("providers").where("slug", "==", "tahoe-adventure-rentals").limit(1).get());
  if (!firstProvider.empty) {
    await db.collection("leads").add({
      providerId: firstProvider.docs[0].id,
      customerName: "Jane Traveler",
      customerEmail: "jane@example.com",
      destination: "South Lake Tahoe",
      dates: "July 10-15, 2025",
      requestedCategories: ["Camping & Tents", "Paddleboarding & Kayaking"],
      message: "Hi! My family of 4 is visiting Tahoe and we'd love to rent camping gear and SUPs. Do you deliver to Camp Richardson?",
      status: "new",
      createdAt: Timestamp.now(),
    });
    console.log("Created sample lead");
  }

  console.log("\nSeed complete!");
}

seed().catch(console.error);
