"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  collection,
  getDocs,
  query,
  where,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Provider, ProviderItem, Category } from "@/types";
import { MapPin, Truck, Mail, Phone, Package } from "lucide-react";
import toast from "react-hot-toast";

export default function ProviderStorefront() {
  const { slug } = useParams<{ slug: string }>();
  const [provider, setProvider] = useState<Provider | null>(null);
  const [items, setItems] = useState<ProviderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCat, setSelectedCat] = useState<Category | "all">("all");

  // Lead form state
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    destination: "",
    dates: "",
    message: "",
    categories: [] as Category[],
  });
  const [sending, setSending] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const snap = await getDocs(
          query(collection(db, "providers"), where("slug", "==", slug))
        );
        if (snap.empty) {
          setLoading(false);
          return;
        }
        const prov = { id: snap.docs[0].id, ...snap.docs[0].data() } as Provider;
        setProvider(prov);

        const itemSnap = await getDocs(
          query(collection(db, "providerItems"), where("providerId", "==", prov.id))
        );
        setItems(
          itemSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ProviderItem))
        );
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    if (slug) load();
  }, [slug]);

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider) return;
    setSending(true);
    try {
      await addDoc(collection(db, "leads"), {
        providerId: provider.id,
        customerName: formData.name,
        customerEmail: formData.email,
        destination: formData.destination,
        dates: formData.dates,
        requestedCategories: formData.categories,
        message: formData.message,
        status: "new",
        createdAt: serverTimestamp(),
      });
      toast.success("Request sent! The provider will be in touch.");
      setShowForm(false);
      setFormData({ name: "", email: "", destination: "", dates: "", message: "", categories: [] });
    } catch (_err) {
      toast.error("Failed to send request. Please try again.");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-gray-500">Loading...</div>
        <Footer />
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900">Provider Not Found</h1>
            <p className="mt-2 text-gray-600">This storefront doesn&apos;t exist or has been removed.</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  // If unpublished, show temporarily unavailable
  if (!provider.published) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900">{provider.businessName}</h1>
            <p className="mt-2 text-gray-600">This storefront is temporarily unavailable.</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const filteredItems =
    selectedCat === "all" ? items : items.filter((i) => i.category === selectedCat);
  const providerCategories = Array.from(new Set(items.map((i) => i.category)));

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* Hero */}
      <div className="relative h-64 bg-gray-800 sm:h-80">
        {provider.heroImage ? (
          <img src={provider.heroImage} alt="" className="h-full w-full object-cover opacity-80" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-emerald-600 to-emerald-800" />
        )}
        <div className="absolute inset-0 bg-black/30" />
        <div className="absolute bottom-0 left-0 right-0 p-6">
          <div className="mx-auto flex max-w-5xl items-end gap-4">
            {provider.logo && (
              <img
                src={provider.logo}
                alt=""
                className="h-20 w-20 rounded-xl border-4 border-white object-cover shadow-lg"
              />
            )}
            <div className="text-white">
              <h1 className="text-3xl font-bold drop-shadow-lg">{provider.businessName}</h1>
              <div className="mt-1 flex items-center gap-1 text-sm text-white/90">
                <MapPin className="h-4 w-4" />
                {provider.serviceArea.city}, {provider.serviceArea.state}
              </div>
            </div>
          </div>
        </div>
      </div>

      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-4 py-8">
          <div className="grid gap-8 lg:grid-cols-3">
            {/* Main content */}
            <div className="lg:col-span-2 space-y-8">
              {/* About */}
              <section>
                <h2 className="text-xl font-bold text-gray-900">About</h2>
                <p className="mt-2 text-gray-600 whitespace-pre-line">{provider.description}</p>
              </section>

              {/* Delivery & Setup */}
              <section>
                <h2 className="text-xl font-bold text-gray-900">Delivery &amp; Setup</h2>
                <div className="mt-2 flex items-start gap-2 text-gray-600">
                  <Truck className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-600" />
                  <p>{provider.deliveryNotes || "Contact provider for delivery details."}</p>
                </div>
              </section>

              {/* Categories */}
              <section>
                <h2 className="text-xl font-bold text-gray-900">Categories</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {provider.categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </section>

              {/* Inventory */}
              <section>
                <h2 className="text-xl font-bold text-gray-900">Available Gear</h2>

                {/* Category filter tabs */}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedCat("all")}
                    className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                      selectedCat === "all"
                        ? "bg-gray-900 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    All ({items.length})
                  </button>
                  {providerCategories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCat(cat)}
                      className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                        selectedCat === cat
                          ? "bg-gray-900 text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {cat} ({items.filter((i) => i.category === cat).length})
                    </button>
                  ))}
                </div>

                {/* Items grid */}
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {filteredItems.length === 0 ? (
                    <p className="col-span-2 py-8 text-center text-gray-500">
                      No items in this category yet.
                    </p>
                  ) : (
                    filteredItems.map((item) => (
                      <div key={item.id} className="rounded-lg border bg-white p-4 shadow-sm">
                        {item.photos.length > 0 && (
                          <img
                            src={item.photos[0]}
                            alt={item.name}
                            className="mb-3 h-40 w-full rounded-md object-cover"
                          />
                        )}
                        <h3 className="font-semibold text-gray-900">{item.name}</h3>
                        <p className="mt-1 text-xs text-emerald-600">{item.category}</p>
                        <p className="mt-1 text-sm text-gray-600">{item.description}</p>
                        {item.dailyPrice && (
                          <p className="mt-2 text-sm font-medium text-gray-900">
                            ${item.dailyPrice}/day
                          </p>
                        )}
                        {item.bundleTags.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {item.bundleTags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* Reviews placeholder */}
              <section>
                <h2 className="text-xl font-bold text-gray-900">Reviews</h2>
                <div className="mt-3 rounded-lg border bg-gray-50 p-6 text-center text-sm text-gray-500">
                  Reviews coming soon. Be the first to rent from {provider.businessName}!
                </div>
              </section>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* CTA card */}
              <div className="rounded-lg border bg-white p-6 shadow-sm">
                <h3 className="font-bold text-gray-900">Get a Quote</h3>
                <p className="mt-1 text-sm text-gray-600">
                  Tell {provider.businessName} what you need and they&apos;ll get back to you.
                </p>
                <Button className="mt-4 w-full" onClick={() => setShowForm(true)}>
                  Request Quote
                </Button>
              </div>

              {/* Contact info */}
              <div className="rounded-lg border bg-white p-6 shadow-sm">
                <h3 className="font-bold text-gray-900">Contact</h3>
                <div className="mt-3 space-y-2 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    {provider.contactEmail}
                  </div>
                  {provider.contactPhone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4" />
                      {provider.contactPhone}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Serves {provider.serviceArea.city}, {provider.serviceArea.state}
                    {provider.serviceArea.radiusMiles > 0 &&
                      ` (${provider.serviceArea.radiusMiles} mi radius)`}
                  </div>
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    {provider.pricingStyle}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Lead form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900">Request a Quote</h2>
            <p className="mt-1 text-sm text-gray-600">
              Send your request to {provider.businessName}
            </p>
            <form onSubmit={handleSubmitLead} className="mt-4 space-y-4">
              <Input
                label="Your name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
              <Input
                label="Your email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
              <Input
                label="Destination / delivery address"
                value={formData.destination}
                onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
              />
              <Input
                label="Travel dates"
                placeholder="e.g. July 10–15"
                value={formData.dates}
                onChange={(e) => setFormData({ ...formData, dates: e.target.value })}
              />
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Categories needed</p>
                <div className="flex flex-wrap gap-2">
                  {provider.categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        const cats = formData.categories.includes(cat)
                          ? formData.categories.filter((c) => c !== cat)
                          : [...formData.categories, cat];
                        setFormData({ ...formData, categories: cats });
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        formData.categories.includes(cat)
                          ? "bg-emerald-600 text-white"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <Textarea
                label="Message (what gear do you need, special requests, etc.)"
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              />
              <div className="flex gap-3">
                <Button type="submit" loading={sending} className="flex-1">
                  Send Request
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
