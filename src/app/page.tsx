"use client";

import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { CATEGORIES, CATEGORY_DESCRIPTIONS } from "@/types";
import {
  MapPin,
  Package,
  Truck,
  ShieldCheck,
  Users,
  Store,
  CheckCircle,
} from "lucide-react";

const HOW_IT_WORKS = [
  {
    icon: MapPin,
    title: "Search by Destination",
    desc: "Tell us where you\u2019re staying and what you need. We\u2019ll show you the best local providers near you.",
  },
  {
    icon: Package,
    title: "One Provider, Most of Your Needs Covered",
    desc: "Our matching system highlights providers who can supply multiple item types \u2014 so you don\u2019t have to coordinate with several vendors.",
  },
  {
    icon: Truck,
    title: "One Delivery, One Point of Contact",
    desc: "Fewer messages. Fewer drop-offs. Less hassle. One simple experience.",
  },
];

const WHY_SECTION = [
  {
    icon: Users,
    title: "One Provider, Not Five",
    desc: "Stop juggling multiple rental companies. Find the best single provider who can cover most of what you need.",
  },
  {
    icon: ShieldCheck,
    title: "Local, Trusted Providers",
    desc: "Every provider has a professional storefront showing their inventory, service area, and reviews.",
  },
  {
    icon: Truck,
    title: "Delivered to Your Stay",
    desc: "Get gear delivered to your hotel, vacation rental, or home \u2014 and picked up when you\u2019re done.",
  },
];

const PROVIDER_BENEFITS = [
  "Showcase your full inventory",
  "Highlight what makes your service great",
  "Receive direct customer inquiries",
  "Use your page as your public homepage",
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* Hero */}
      <section className="relative bg-gradient-to-br from-emerald-600 to-emerald-800 text-white">
        <div className="mx-auto max-w-7xl px-4 py-24 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            One Local Provider.<br />Everything You Need for Your Stay.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-emerald-100">
            Traveling with family, friends, or a group? Find one trusted local
            provider who can supply baby gear, beach gear, outdoor equipment,
            mobility items, and home comforts &mdash; delivered right to where
            you&apos;re staying.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link href="/search">
              <Button size="lg" className="bg-white text-emerald-700 hover:bg-gray-100">
                Find Gear at Your Destination
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-emerald-700">
                List Your Gear Business
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="text-center text-3xl font-bold text-gray-900">How It Works</h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            {HOW_IT_WORKS.map((f) => (
              <div key={f.title} className="text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                  <f.icon className="h-7 w-7 text-emerald-600" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-gray-900">{f.title}</h3>
                <p className="mt-2 text-sm text-gray-600">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What You Can Rent */}
      <section className="bg-gray-50 py-20">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="text-center text-3xl font-bold text-gray-900">What You Can Rent</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-gray-600">
            HomeAwayGear connects you with local providers offering a wide range
            of rental items for travel and short stays:
          </p>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((cat) => (
              <div
                key={cat}
                className="rounded-lg border bg-white px-5 py-4 shadow-sm hover:shadow-md transition"
              >
                <h3 className="font-semibold text-gray-900">{cat}</h3>
                <p className="mt-1 text-sm text-gray-600">
                  {CATEGORY_DESCRIPTIONS[cat]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why HomeAwayGear */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="text-center text-3xl font-bold text-gray-900">Why HomeAwayGear</h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            {WHY_SECTION.map((f) => (
              <div key={f.title} className="text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                  <f.icon className="h-7 w-7 text-emerald-600" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-gray-900">{f.title}</h3>
                <p className="mt-2 text-sm text-gray-600">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* For Service Providers */}
      <section className="bg-gray-50 py-20">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
            <Store className="h-7 w-7 text-emerald-600" />
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900">For Service Providers</h2>
          <p className="mt-2 text-xl text-gray-700">
            Turn Your Rental Business Into a Shareable Storefront
          </p>
          <p className="mt-4 text-gray-600">
            Create a beautiful, public page for your rental business &mdash; like your
            own mini-website &mdash; and get discovered by travelers visiting your area.
          </p>
          <ul className="mt-6 inline-flex flex-col items-start gap-3 text-left">
            {PROVIDER_BENEFITS.map((b) => (
              <li key={b} className="flex items-center gap-2 text-gray-700">
                <CheckCircle className="h-5 w-5 flex-shrink-0 text-emerald-500" />
                {b}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-gray-500">
            Simple monthly subscription. No commissions on rentals.
          </p>
          <Link href="/signup" className="mt-6 inline-block">
            <Button size="lg">Get Started &mdash; $9/month</Button>
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
