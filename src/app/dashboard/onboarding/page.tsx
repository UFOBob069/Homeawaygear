"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { collection, addDoc, serverTimestamp, query, where, getDocs } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { useAuth } from "@/lib/hooks";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { CATEGORIES, Category } from "@/types";
import { slugify } from "@/lib/utils";
import toast from "react-hot-toast";

const STEPS = ["Business Info", "Service Area", "Categories", "Details"];

export default function OnboardingPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    businessName: "",
    description: "",
    city: "",
    state: "",
    zipCodes: "",
    radiusMiles: 25,
    categories: [] as Category[],
    deliveryNotes: "",
    contactEmail: "",
    contactPhone: "",
    pricingStyle: "daily",
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [heroFile, setHeroFile] = useState<File | null>(null);

  const update = (field: string, value: any) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const toggleCategory = (cat: Category) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }));
  };

  const canProceed = () => {
    switch (step) {
      case 0:
        return form.businessName.trim() && form.description.trim();
      case 1:
        return form.city.trim() && form.state.trim();
      case 2:
        return form.categories.length > 0;
      case 3:
        return form.contactEmail.trim();
      default:
        return false;
    }
  };

  const uploadFile = async (file: File, path: string): Promise<string> => {
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  };

  const handleSubmit = async () => {
    if (!user) return;
    setSaving(true);
    try {
      // Check for existing provider
      const existing = await getDocs(
        query(collection(db, "providers"), where("uid", "==", user.uid))
      );
      if (!existing.empty) {
        toast.error("You already have a provider profile.");
        router.push("/dashboard");
        return;
      }

      let logoUrl = "";
      let heroUrl = "";
      if (logoFile) {
        logoUrl = await uploadFile(logoFile, `providers/${user.uid}/logo`);
      }
      if (heroFile) {
        heroUrl = await uploadFile(heroFile, `providers/${user.uid}/hero`);
      }

      const slug = slugify(form.businessName);

      await addDoc(collection(db, "providers"), {
        uid: user.uid,
        businessName: form.businessName.trim(),
        slug,
        logo: logoUrl,
        heroImage: heroUrl,
        description: form.description.trim(),
        serviceArea: {
          city: form.city.trim(),
          state: form.state.trim(),
          zipCodes: form.zipCodes
            .split(",")
            .map((z) => z.trim())
            .filter(Boolean),
          radiusMiles: form.radiusMiles,
        },
        categories: form.categories,
        deliveryNotes: form.deliveryNotes.trim(),
        contactEmail: form.contactEmail.trim() || user.email,
        contactPhone: form.contactPhone.trim(),
        pricingStyle: form.pricingStyle,
        published: false, // Will be true after subscribing
        subscriptionStatus: null,
        onboardingComplete: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      toast.success("Profile created! Now subscribe to go live.");
      router.push("/dashboard/billing");
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900">Set Up Your Storefront</h1>

      {/* Progress */}
      <div className="mt-6 flex gap-2">
        {STEPS.map((s, i) => (
          <div
            key={s}
            className={`flex-1 rounded-full h-2 ${
              i <= step ? "bg-emerald-500" : "bg-gray-200"
            }`}
          />
        ))}
      </div>
      <p className="mt-2 text-sm text-gray-500">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>

      <div className="mt-8 rounded-lg border bg-white p-6">
        {/* Step 0: Business Info */}
        {step === 0 && (
          <div className="space-y-4">
            <Input
              label="Business Name"
              required
              value={form.businessName}
              onChange={(e) => update("businessName", e.target.value)}
              placeholder="e.g. Mountain Gear Co."
            />
            <Textarea
              label="Description"
              required
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Tell travelers about your rental business..."
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Logo (optional)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                className="text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Hero Image (optional)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setHeroFile(e.target.files?.[0] || null)}
                className="text-sm"
              />
            </div>
          </div>
        )}

        {/* Step 1: Service Area */}
        {step === 1 && (
          <div className="space-y-4">
            <Input
              label="City"
              required
              value={form.city}
              onChange={(e) => update("city", e.target.value)}
              placeholder="e.g. Lake Tahoe"
            />
            <Input
              label="State"
              required
              value={form.state}
              onChange={(e) => update("state", e.target.value)}
              placeholder="e.g. CA"
            />
            <Input
              label="Zip codes served (comma-separated)"
              value={form.zipCodes}
              onChange={(e) => update("zipCodes", e.target.value)}
              placeholder="e.g. 96150, 96151, 96152"
            />
            <Input
              label="Service radius (miles)"
              type="number"
              value={form.radiusMiles}
              onChange={(e) => update("radiusMiles", parseInt(e.target.value) || 0)}
            />
          </div>
        )}

        {/* Step 2: Categories */}
        {step === 2 && (
          <div>
            <p className="text-sm text-gray-600 mb-4">
              Select all the gear categories you offer:
            </p>
            <div className="grid grid-cols-2 gap-3">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => toggleCategory(cat)}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium text-left transition ${
                    form.categories.includes(cat)
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : "border-gray-200 text-gray-700 hover:border-gray-300"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Details */}
        {step === 3 && (
          <div className="space-y-4">
            <Input
              label="Contact Email"
              type="email"
              required
              value={form.contactEmail}
              onChange={(e) => update("contactEmail", e.target.value)}
              placeholder={user?.email || "you@example.com"}
            />
            <Input
              label="Contact Phone (optional)"
              type="tel"
              value={form.contactPhone}
              onChange={(e) => update("contactPhone", e.target.value)}
            />
            <Textarea
              label="Delivery & Setup Notes"
              value={form.deliveryNotes}
              onChange={(e) => update("deliveryNotes", e.target.value)}
              placeholder="e.g. Free delivery within 10 miles. Setup included for camping gear."
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Pricing Style
              </label>
              <select
                value={form.pricingStyle}
                onChange={(e) => update("pricingStyle", e.target.value)}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="daily">Daily rates</option>
                <option value="weekly">Weekly rates</option>
                <option value="custom">Custom quotes</option>
              </select>
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="mt-6 flex justify-between">
          {step > 0 ? (
            <Button variant="outline" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          ) : (
            <div />
          )}
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep(step + 1)} disabled={!canProceed()}>
              Continue
            </Button>
          ) : (
            <Button onClick={handleSubmit} loading={saving} disabled={!canProceed()}>
              Create Storefront
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
