"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { rankProviders } from "@/lib/matching";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { Category, Provider, ProviderItem, ProviderMatch } from "@/types";
import { CheckCircle, XCircle, Truck, MapPin } from "lucide-react";

function ResultsContent() {
  const searchParams = useSearchParams();
  const destination = searchParams.get("dest") || "";
  const categories = (searchParams.get("cats") || "").split(",").filter(Boolean) as Category[];
  const dates = searchParams.get("dates") || "";

  const [matches, setMatches] = useState<ProviderMatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchResults() {
      try {
        const provSnap = await getDocs(
          query(collection(db, "providers"), where("published", "==", true))
        );
        const providers = provSnap.docs.map(
          (d) => ({ id: d.id, ...d.data() } as Provider)
        );

        const destLower = destination.toLowerCase();
        const localProviders = providers.filter((p) => {
          const area = p.serviceArea;
          if (area.city.toLowerCase().includes(destLower)) return true;
          if (area.state.toLowerCase().includes(destLower)) return true;
          if (area.zipCodes.some((z) => z.includes(destLower))) return true;
          if (`${area.city}, ${area.state}`.toLowerCase().includes(destLower)) return true;
          return false;
        });

        const allItems: ProviderItem[] = [];
        for (const p of localProviders) {
          const itemSnap = await getDocs(
            query(collection(db, "providerItems"), where("providerId", "==", p.id))
          );
          allItems.push(
            ...itemSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ProviderItem))
          );
        }

        const ranked = rankProviders(localProviders, allItems, categories);
        setMatches(ranked);
      } catch (err) {
        console.error("Error fetching results:", err);
      } finally {
        setLoading(false);
      }
    }

    if (categories.length > 0 && destination) {
      fetchResults();
    } else {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination, searchParams.get("cats")]);

  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Gear Providers near {destination}
        </h1>
        <p className="mt-1 text-gray-600">
          Searching for {categories.length} {categories.length === 1 ? "category" : "categories"}
          {dates && ` — ${dates}`}
        </p>
        <Link href="/search" className="mt-2 inline-block text-sm text-emerald-600 hover:underline">
          &larr; Modify search
        </Link>
      </div>

      {loading ? (
        <div className="py-20 text-center text-gray-500">Searching providers...</div>
      ) : matches.length === 0 ? (
        <div className="rounded-lg border bg-white p-12 text-center">
          <p className="text-lg font-medium text-gray-900">No providers found</p>
          <p className="mt-2 text-gray-600">
            Try a different destination or broaden your category selection.
          </p>
          <Link href="/search" className="mt-4 inline-block">
            <Button variant="outline">Back to Search</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {matches[0].coverageScore > 0 && (
            <div className="rounded-lg border-2 border-emerald-500 bg-emerald-50 p-4">
              <p className="text-sm font-semibold text-emerald-800">
                Best Single Provider Match
              </p>
              <p className="text-sm text-emerald-700">
                {matches[0].provider.businessName} covers{" "}
                {matches[0].coveredCategories.length} of {categories.length} categories
                you need — one delivery, one point of contact.
              </p>
            </div>
          )}

          {matches.map((match, idx) => (
            <div
              key={match.provider.id}
              className={`rounded-lg border bg-white p-6 shadow-sm transition hover:shadow-md ${
                idx === 0 ? "ring-2 ring-emerald-500" : ""
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    {match.provider.logo && (
                      <img
                        src={match.provider.logo}
                        alt=""
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    )}
                    <div>
                      <h2 className="text-lg font-bold text-gray-900">
                        {match.provider.businessName}
                      </h2>
                      <div className="flex items-center gap-1 text-sm text-gray-500">
                        <MapPin className="h-3.5 w-3.5" />
                        {match.provider.serviceArea.city}, {match.provider.serviceArea.state}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <span className="text-emerald-600">
                        Covers {match.coveredCategories.length} of {categories.length} needs
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">
                        {match.coverageScore}% match
                      </span>
                    </div>

                    <div className="mt-2 h-2 w-full rounded-full bg-gray-200">
                      <div
                        className="h-2 rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${match.coverageScore}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {match.coveredCategories.map((cat) => (
                        <span key={cat} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700">
                          <CheckCircle className="h-3 w-3" /> {cat}
                        </span>
                      ))}
                      {match.missingCategories.map((cat) => (
                        <span key={cat} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-xs text-red-600">
                          <XCircle className="h-3 w-3" /> {cat}
                        </span>
                      ))}
                    </div>
                  </div>

                  {match.provider.deliveryNotes && (
                    <div className="mt-3 flex items-start gap-2 text-sm text-gray-600">
                      <Truck className="mt-0.5 h-4 w-4 flex-shrink-0" />
                      {match.provider.deliveryNotes}
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-end gap-2">
                  <span className="text-sm text-gray-500">
                    {match.totalItems} items available
                  </span>
                  <Link href={`/p/${match.provider.slug}`}>
                    <Button>View Storefront</Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function ResultsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-gray-50 py-12">
        <div className="mx-auto max-w-5xl px-4">
          <Suspense fallback={<div className="py-20 text-center text-gray-500">Loading...</div>}>
            <ResultsContent />
          </Suspense>
        </div>
      </main>
      <Footer />
    </div>
  );
}
