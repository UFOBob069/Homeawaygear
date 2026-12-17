"use client";
import { useState } from "react";

import dynamic from "next/dynamic";
import { useAuth, useProvider } from "@/lib/hooks";
import { hostRequest, upload } from "@/lib/host-client";
import { type LocationPin, categorize } from "@/lib/directory";
import { CATEGORIES, type Provider } from "@/types";
import toast from "react-hot-toast";
const MapView = dynamic(() => import("@/components/Map"), { ssr: false });

export default function Storefront() {
  const { user } = useAuth(),
    { provider, loading } = useProvider(user?.uid);
  return user && !loading ? (
    <Profile provider={provider} email={user.email || ""} />
  ) : null;
}
const imageTypes = "image/jpeg,image/png,image/webp";
function Profile({
  provider: p,
  email,
}: {
  provider: Provider | null;
  email: string;
}) {
  const [method, setMethod] = useState(
    p?.handoff && p.handoff !== "ask" ? p.handoff : "both",
  );
  const [pin, setPin] = useState<LocationPin | undefined>(p?.coordinates);
  const [busy, setBusy] = useState(false),
    [zip, setZip] = useState(p?.serviceArea.zipCodes.join(", ") || "");

  async function locate() {
    const first = zip.split(",")[0].trim();
    if (!/^\d{5}$/.test(first))
      return toast.error("Enter a US ZIP code or click the map.");
    try {
      const res = await fetch("https://api.zippopotam.us/us/" + first);
      const place = (await res.json()).places[0];
      setPin({ lat: Number(place.latitude), lng: Number(place.longitude) });
    } catch {
      toast.error("Couldn’t locate that ZIP. Choose a point on the map.");
    }
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget),
      v = (name: string) => String(form.get(name) || "").trim();
    try {
      const input = {
        businessName: v("name"),
        website: v("website"),
        description: v("description"),
        contactEmail: v("email"),
        contactPhone: v("phone"),
        handoff: method,
        pickupHours: v("pickup"),
        deliveryHours: v("delivery"),
        deliveryNotes: v("notes"),
        coordinates: pin,
        serviceArea: {
          city: v("city"),
          state: v("state"),
          zipCodes: zip
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          radiusMiles: Number(v("radius")),
        },
        logo: (await upload(form.get("logo") as File)) || p?.logo || "",
        heroImage:
          (await upload(form.get("cover") as File)) || p?.heroImage || "",
        categories: form.getAll("category"),
        pricingStyle: v("style"),
      };
      await hostRequest("profile", input);
      toast.success(
        p ? "Storefront updated" : "Storefront created. Add your gear next.",
      );
      // Start the new host session with a fresh profile query, even on slow networks.
      if (!p) window.location.replace("/dashboard/items");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="formFields profile" onSubmit={save}>
      <h1>{p ? "Edit your storefront" : "Set up your storefront"}</h1>
      <p>Travelers will see these details when you publish your listings.</p>
      <section>
        <h3>Public profile</h3>
        <label>
          Your name or business name
          <input
            required
            name="name"
            maxLength={100}
            defaultValue={p?.businessName}
          />
        </label>
        <label>
          About you
          <textarea
            required
            name="description"
            maxLength={2000}
            defaultValue={p?.description}
          />
        </label>
        <div className="pair">
          <label>
            Private inquiry email (changing it hides your listings until
            verified in Billing)
            <input
              type="email"
              name="email"
              required
              defaultValue={p?.contactEmail || email}
            />
          </label>
          <label>
            Private phone (optional)
            <input type="tel" name="phone" defaultValue={p?.contactPhone} />
          </label>
        </div>
        <label>
          Public website (optional)
          <input
            inputMode="url"
            name="website"
            autoComplete="url"
            placeholder="yourshop.com"
            maxLength={500}
            defaultValue={p?.website}
          />
          <small>
            Travelers can visit your site directly from your storefront.
          </small>
        </label>
        <div className="pair">
          <label>
            Profile photo or logo (optional)
            {p?.logo && <img alt="" src={p.logo} />}
            <input type="file" accept={imageTypes} name="logo" />
          </label>
          <label>
            Cover photo (optional)
            {p?.heroImage && <img alt="" src={p.heroImage} />}
            <input type="file" accept={imageTypes} name="cover" />
          </label>
        </div>
      </section>
      <section>
        <h3>Service area</h3>
        <div className="pair">
          <label>
            City
            <input required name="city" defaultValue={p?.serviceArea.city} />
          </label>
          <label>
            State or region
            <input name="state" required defaultValue={p?.serviceArea.state} />
          </label>
        </div>
        <div className="pair">
          <label>
            ZIP codes served (comma separated)
            <input value={zip} onChange={(e) => setZip(e.target.value)} />
          </label>
          <label>
            Service radius (miles)
            <input
              required
              type="number"
              min={0}
              max={500}
              name="radius"
              defaultValue={p?.serviceArea.radiusMiles ?? 15}
            />
          </label>
        </div>
        <p>
          Click the map to mark a public meeting area. Avoid sharing your home
          address.
        </p>
        <button type="button" onClick={locate} className="pill">
          Find first US ZIP on map
        </button>
        <MapView pick={pin} onPick={setPin} />
        <small>
          {pin
            ? "Public pin at " + pin.lat + ", " + pin.lng
            : "No pin yet. You’ll appear in the list only."}
        </small>
      </section>
      <section>
        <h3>Pickup and delivery</h3>
        <label>
          Handoff options
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as typeof method)}
          >
            <option value="both">Pickup and delivery</option>
            <option value="pickup">Pickup only</option>
            <option value="delivery">Delivery only</option>
          </select>
        </label>
        {method !== "delivery" && (
          <label>
            Pickup hours
            <input
              required
              name="pickup"
              placeholder="Mon–Sat, 8 am to 5 pm"
              defaultValue={p?.pickupHours}
            />
          </label>
        )}
        {method !== "pickup" && (
          <label>
            Delivery hours
            <input
              required
              name="delivery"
              placeholder="Daily, by appointment"
              defaultValue={p?.deliveryHours}
            />
          </label>
        )}
        <label>
          Delivery fees, returns and other details
          <textarea name="notes" defaultValue={p?.deliveryNotes} />
        </label>
        <label>
          Pricing style
          <select name="style" defaultValue={p?.pricingStyle || "daily"}>
            <option value="daily">Daily rates</option>
            <option value="weekly">Weekly rates</option>
            <option value="custom">Custom quotes</option>
          </select>
        </label>
        <details>
          <summary>Gear categories</summary>
          <div className="pair">
            {CATEGORIES.map((c) => (
              <label key={c}>
                <input
                  type="checkbox"
                  name="category"
                  value={c}
                  defaultChecked={p?.categories.some(
                    (k) => categorize(k, "") === c,
                  )}
                />
                {c}
              </label>
            ))}
          </div>
        </details>
      </section>
      <button className="action" disabled={busy}>
        {busy ? "Saving…" : p ? "Save changes" : "Continue to gear"}
      </button>
    </form>
  );
}
