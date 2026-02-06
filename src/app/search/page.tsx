"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CATEGORIES, Category } from "@/types";

export default function SearchPage() {
  const router = useRouter();
  const [destination, setDestination] = useState("");
  const [dates, setDates] = useState("");
  const [selected, setSelected] = useState<Set<Category>>(new Set());

  const toggle = (cat: Category) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) { next.delete(cat); } else { next.add(cat); }
      return next;
    });
  };

  const handleSearch = () => {
    if (!destination.trim() || selected.size === 0) return;
    const params = new URLSearchParams({
      dest: destination.trim(),
      cats: Array.from(selected).join(","),
      ...(dates && { dates }),
    });
    router.push(`/providers?${params.toString()}`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-gray-50 py-12">
        <div className="mx-auto max-w-3xl px-4">
          <h1 className="text-3xl font-bold text-gray-900">Find Gear at Your Destination</h1>
          <p className="mt-2 text-gray-600">
            Tell us where you&apos;re going and what you need. We&apos;ll find the best single provider.
          </p>

          {/* Destination */}
          <div className="mt-8 space-y-4">
            <Input
              label="Destination (city + state or zip code)"
              placeholder="e.g. Lake Tahoe, CA or 96150"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
            <Input
              label="Travel dates (optional)"
              placeholder="e.g. July 10–15"
              value={dates}
              onChange={(e) => setDates(e.target.value)}
            />
          </div>

          {/* Category selection */}
          <div className="mt-8">
            <p className="text-sm font-medium text-gray-700 mb-3">
              What gear do you need? (select all that apply)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => toggle(cat)}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition
                    ${
                      selected.has(cat)
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <Button
              size="lg"
              onClick={handleSearch}
              disabled={!destination.trim() || selected.size === 0}
              className="w-full sm:w-auto"
            >
              Search Providers ({selected.size} {selected.size === 1 ? "category" : "categories"})
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
