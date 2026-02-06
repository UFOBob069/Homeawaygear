"use client";

import { useState } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
import { useAuth, useProvider, useProviderItems } from "@/lib/hooks";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { CATEGORIES, Category, ProviderItem } from "@/types";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";

interface ItemForm {
  name: string;
  category: Category;
  description: string;
  dailyPrice: string;
  bundleTags: string;
}

const emptyForm: ItemForm = {
  name: "",
  category: CATEGORIES[0],
  description: "",
  dailyPrice: "",
  bundleTags: "",
};

export default function ItemsPage() {
  const { user } = useAuth();
  const { provider } = useProvider(user?.uid);
  const { items, loading } = useProviderItems(provider?.id);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ItemForm>(emptyForm);
  const [photos, setPhotos] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  const update = (field: keyof ItemForm, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setPhotos([]);
    setShowForm(true);
  };

  const openEdit = (item: ProviderItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      description: item.description,
      dailyPrice: item.dailyPrice?.toString() || "",
      bundleTags: item.bundleTags.join(", "),
    });
    setPhotos([]);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!provider || !user) return;
    setSaving(true);
    try {
      // Upload photos
      const photoUrls: string[] = [];
      for (const file of photos) {
        const path = `providers/${user.uid}/items/${Date.now()}_${file.name}`;
        const storageRef = ref(storage, path);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);
        photoUrls.push(url);
      }

      const data = {
        providerId: provider.id,
        name: form.name.trim(),
        category: form.category,
        description: form.description.trim(),
        dailyPrice: form.dailyPrice ? parseFloat(form.dailyPrice) : null,
        bundleTags: form.bundleTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        // Update existing — only add new photos
        const existing = items.find((i) => i.id === editingId);
        await updateDoc(doc(db, "providerItems", editingId), {
          ...data,
          photos: [...(existing?.photos || []), ...photoUrls],
        });
        toast.success("Item updated");
      } else {
        await addDoc(collection(db, "providerItems"), {
          ...data,
          photos: photoUrls,
          createdAt: serverTimestamp(),
        });
        toast.success("Item created");
      }
      setShowForm(false);
    } catch (err) {
      toast.error("Failed to save item");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this item?")) return;
    try {
      await deleteDoc(doc(db, "providerItems", id));
      toast.success("Item deleted");
    } catch (err) {
      toast.error("Failed to delete");
    }
  };

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Items</h1>
          <p className="text-sm text-gray-600">{items.length} items in your inventory</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" /> Add Item
        </Button>
      </div>

      {/* Items list */}
      {items.length === 0 ? (
        <div className="mt-8 rounded-lg border bg-white p-12 text-center">
          <p className="text-gray-600">No items yet. Add your first gear item.</p>
          <Button className="mt-4" onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add Item
          </Button>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="rounded-lg border bg-white p-4 shadow-sm">
              {item.photos.length > 0 && (
                <img
                  src={item.photos[0]}
                  alt={item.name}
                  className="mb-3 h-32 w-full rounded-md object-cover"
                />
              )}
              <h3 className="font-semibold text-gray-900">{item.name}</h3>
              <p className="text-xs text-emerald-600">{item.category}</p>
              <p className="mt-1 text-sm text-gray-600 line-clamp-2">{item.description}</p>
              {item.dailyPrice && (
                <p className="mt-1 text-sm font-medium">${item.dailyPrice}/day</p>
              )}
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                  <Pencil className="mr-1 h-3 w-3" /> Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(item.id)}>
                  <Trash2 className="h-3 w-3 text-red-500" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                {editingId ? "Edit Item" : "Add Item"}
              </h2>
              <button onClick={() => setShowForm(false)}>
                <X className="h-5 w-5 text-gray-400" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <Input
                label="Item Name"
                required
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder="e.g. 4-Person Tent"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => update("category", e.target.value as any)}
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <Textarea
                label="Description"
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Brief description of the item..."
              />
              <Input
                label="Daily Price ($) — optional"
                type="number"
                step="0.01"
                value={form.dailyPrice}
                onChange={(e) => update("dailyPrice", e.target.value)}
              />
              <Input
                label="Bundle Tags (comma-separated, optional)"
                value={form.bundleTags}
                onChange={(e) => update("bundleTags", e.target.value)}
                placeholder="e.g. beach-day, family-camping"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Photos
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="text-sm"
                  onChange={(e) => setPhotos(Array.from(e.target.files || []))}
                />
              </div>
              <div className="flex gap-3">
                <Button onClick={handleSave} loading={saving} className="flex-1">
                  {editingId ? "Update Item" : "Create Item"}
                </Button>
                <Button variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
