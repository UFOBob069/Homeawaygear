"use client";

import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { CATEGORIES } from "@/types";
import { MapPin, Package, Truck, Star } from "lucide-react";

const FEATURES = [
  {
    icon: MapPin,
    title: "Search by Destination",
    desc: "Enter where you're traveling and we'll find local gear providers near you.",
  },
  {
    icon: Package,
    title: "One Provider, All Your Gear",
    desc: "Our matching algorithm finds the single best provider who covers everything you need.",
  },
  {
    icon: Truck,
    title: "One Delivery, One Contact",
    desc: "Skip the hassle of coordinating multiple rentals. One drop-off, one pickup.",
  },
  {
    icon: Star,
    title: "Premium Local Providers",
    desc: "Every provider is vetted and maintains a professional storefront with their full inventory.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* Hero */}
      <section className="relative bg-gradient-to-br from-emerald-600 to-emerald-800 text-white">
        <div className="mx-auto max-w-7xl px-4 py-24 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Rent Outdoor Gear<br />At Your Destination
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-emerald-100">
            Traveling for adventure? Find one local provider who has everything
            you need — camping, beach, ski, hiking gear and more — delivered to
            where you&apos;re staying.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link href="/search">
              <Button size="lg" className="bg-white text-emerald-700 hover:bg-gray-100">
                Find Gear Now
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
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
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

      {/* Categories */}
      <section className="bg-gray-50 py-20">
        <div className="mx-auto max-w-7xl px-4">
          <h2 className="text-center text-3xl font-bold text-gray-900">Gear Categories</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-gray-600">
            From beach chairs to backcountry tents, our providers cover it all.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.map((cat) => (
              <div
                key={cat}
                className="rounded-lg border bg-white px-4 py-3 text-center text-sm font-medium text-gray-700 shadow-sm hover:shadow-md transition"
              >
                {cat}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA for providers */}
      <section className="py-20">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-3xl font-bold text-gray-900">
            Are You a Gear Rental Provider?
          </h2>
          <p className="mt-4 text-gray-600">
            Get a beautiful, shareable storefront and connect with travelers
            visiting your area. Monthly subscription — no commission on rentals.
          </p>
          <Link href="/signup" className="mt-8 inline-block">
            <Button size="lg">Get Started — $49/mo</Button>
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
