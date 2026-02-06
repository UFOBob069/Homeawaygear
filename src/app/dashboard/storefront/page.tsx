"use client";

import { useState, useEffect } from "react";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { useAuth, useProvider } from "@/lib/hooks";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { CATEGORIES, Category } from "@/types";
import toast from "react-hot-toast";

export default function StorefrontEditPage() {
  const { user } = useAuth();
  const { provider, loading } = useProvider(user?.uid);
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

  // Populate form when provider loads
  useEffect(() => {
    if (provider) {
      setForm({
        businessName: provider.businessName,
        description: provider.description,
        city: provider.serviceArea.city,
        state: provider.serviceArea.state,
        zipCodes: provider.serviceArea.zipCodes.join(", "),
        radiusMiles: provider.serviceArea.radiusMiles,
        categories: provider.categories,
        deliveryNotes: provider.deliveryNotes,
        contactEmail: provider.contactEmail,
        contactPhone: provider.contactPhone || "",
        pricingStyle: provider.pricingStyle,
      });
    }
  }, [provider]);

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

  const handleImageUpload = async (file: File, type: "logo" | "hero") => {
    if (!provider || !user) return;
    try {
      const storageRef = ref(storage, `providers/${user.uid}/${type}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      await updateDoc(doc(db, "providers", provider.id), {
        [type === "logo" ? "logo" : "heroImage"]: url,
        updatedAt: serverTimestamp(),
      });
      toast.success(`${type === "logo" ? "Logo" : "Hero image"} updated`);
    } catch (err) {
      toast.error("Upload failed");
    }
  };

  const handleSave = async () => {
    if (!provider) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "providers", provider.id), {
        businessName: form.businessName.trim(),
        description: form.description.trim(),
        serviceArea: {
          city: form.city.trim(),
          state: form.state.trim(),
          zipCodes: form.zipCodes.split(",").map((z) => z.trim()).filter(Boolean),
          radiusMiles: form.radiusMiles,
        },
        categories: form.categories,
        deliveryNotes: form.deliveryNotes.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        pricingStyle: form.pricingStyle,
        updatedAt: serverTimestamp(),
      });
      toast.success("Storefront updated");
    } catch (err) {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-gray-500">Loading...</div>;
  if (!provider) return <div className="text-gray-500">No profile found.</div>;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900">Edit Storefront</h1>
      <p className="mt-1 text-sm text-gray-600">
        Update your public profile at /p/{provider.slug}
      </p>

      <div className="mt-6 space-y-6">
        {/* Images */}
        <div className="rounded-lg border bg-white p-6">
          <h2 className="font-semibold text-gray-900">Images</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Logo</label>
              {provider.logo && (
                <img src={provider.logo} alt="" className="mb-2 h-16 w-16 rounded-lg object-cover" />
              )}
              <input
                type="file"
                accept="image/*"
                className="text-sm"
                onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], "logo")}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hero Image</label>
              {provider.heroImage && (
                <img src={provider.heroImage} alt="" className="mb-2 h-16 w-full rounded-lg object-cover" />
              )}
              <input
                type="file"
                accept="image/*"
                className="text-sm"
                onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], "hero")}
              />
            </div>
          </div>
        </div>

        {/* Profile */}
        <div className="rounded-lg border bg-white p-6 space-y-4">
          <h2 className="font-semibold text-gray-900">Profile</h2>
          <Input
            label="Business Name"
            value={form.businessName}
            onChange={(e) => update("businessName", e.target.value)}
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
          />
          <Input
            label="Contact Email"
            type="email"
            value={form.contactEmail}
            onChange={(e) => update("contactEmail", e.target.value)}
          />
          <Input
            label="Contact Phone"
            value={form.contactPhone}
            onChange={(e) => update("contactPhone", e.target.value)}
          />
          <Textarea
            label="Delivery & Setup Notes"
            value={form.deliveryNotes}
            onChange={(e) => update("deliveryNotes", e.target.value)}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Pricing Style</label>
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

        {/* Service area */}
        <div className="rounded-lg border bg-white p-6 space-y-4">
          <h2 className="font-semibold text-gray-900">Service Area</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="City" value={form.city} onChange={(e) => update("city", e.target.value)} />
            <Input label="State" value={form.state} onChange={(e) => update("state", e.target.value)} />
          </div>
          <Input
            label="Zip Codes (comma-separated)"
            value={form.zipCodes}
            onChange={(e) => update("zipCodes", e.target.value)}
          />
          <Input
            label="Radius (miles)"
            type="number"
            value={form.radiusMiles}
            onChange={(e) => update("radiusMiles", parseInt(e.target.value) || 0)}
          />
        </div>

        {/* Categories */}
        <div className="rounded-lg border bg-white p-6">
          <h2 className="font-semibold text-gray-900 mb-3">Categories</h2>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => toggleCategory(cat)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium text-left transition ${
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

        <Button onClick={handleSave} loading={saving} size="lg" className="w-full">
          Save Changes
        </Button>
      </div>
    </div>
  );
}
