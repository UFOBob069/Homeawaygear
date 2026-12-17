"use client";
import { signupReferral } from "@/lib/recruitment";
import { track, campaign } from "@/lib/analytics";
import { version } from "@/lib/policies";
import Link from "next/link";
import { useState, useEffect } from "react";
import { ArrowRight, MapPin, Truck, Store, ArrowLeftRight } from "lucide-react";
import { useAuth } from "@/lib/hooks";
import { hostRequest } from "@/lib/host-client";
import type { LocationPin } from "@/lib/directory";
import { HostProgress } from "@/components/HostProgress";

const choices = [
  ["pickup", "Pickup", Store],
  ["delivery", "Delivery", Truck],
  ["both", "Both", ArrowLeftRight],
] as const;

export default function Setup() {
  const { user } = useAuth();
  const [method, setMethod] = useState<(typeof choices)[number][0]>("pickup");
  const [zip, setZip] = useState("");
  const [manual, setManual] = useState(false);
  const [place, setPlace] = useState<{
    zip: string;
    city: string;
    state: string;
    coords?: LocationPin;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const validZip = /^\d{5}$/.test(zip);
  const matched = validZip && zip === place?.zip ? place : undefined;

  useEffect(() => {
    if (manual || !validZip) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    let current = true;
    async function lookup() {
      try {
        const res = await fetch("https://api.zippopotam.us/us/" + zip, {
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const p = (await res.json()).places[0];
        const lat = Number(p.latitude),
          lng = Number(p.longitude);
        if (
          !p["place name"] ||
          !p["state abbreviation"] ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lng)
        )
          throw Error();
        if (current)
          setPlace({
            zip,
            city: p["place name"],
            state: p["state abbreviation"],
            coords: { lat, lng },
          });
      } catch {
        if (current) setPlace({ zip, city: "", state: "" });
      } finally {
        clearTimeout(timer);
      }
    }
    lookup();
    return () => {
      current = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [zip, manual, validZip]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user?.email || busy) return;
    const data = new FormData(e.currentTarget);
    const field = (name: string) => String(data.get(name) || "").trim();
    const city = field("city"),
      state = field("state"),
      businessName = field("name");
    if (!city || !state || !businessName)
      return setError("Enter your public name, city and state or region.");
    if (businessName.includes("@"))
      return setError("Use a public name without an email address.");
    setBusy(true);
    setError("");
    try {
      const hours = field("hours") || "By appointment";
      if (process.env.NEXT_PUBLIC_DIRECTORY_BACKEND === "supabase")
        await hostRequest("launch", {
          action: "consent",
          version,
          updates: data.get("updates") === "on",
          ...campaign(),
          ...signupReferral(),
        });
      const saved = await hostRequest("profile", {
        businessName,
        description:
          "Contact " + businessName + " about gear rentals in " + city + ".",
        contactEmail: user.email,
        contactPhone: "",
        handoff: method,
        pickupHours: method === "delivery" ? "" : hours,
        deliveryHours: method === "pickup" ? "" : hours,
        deliveryNotes: "",
        serviceArea: {
          city,
          state,
          zipCodes: manual ? [] : [zip],
          radiusMiles: 0,
        },
        coordinates: manual ? undefined : matched?.coords,
        categories: [],
        logo: "",
        heroImage: "",
        pricingStyle: "daily",
      });
      if (saved.created) track("storefront_created");
      // Dashboard layout routes to gear once the saved profile arrives.
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <form className="formFields quickSetup" onSubmit={save}>
      <HostProgress step={2} />
      <div>
        <h1>Where do you rent gear?</h1>
        <p>
          Travelers will see your public name and area. Your email stays
          private.
        </p>
      </div>
      <label>
        Your name or business name
        <input
          required
          name="name"
          autoComplete="organization"
          maxLength={100}
          placeholder="Sam’s Beach Rentals"
        />
      </label>
      <div>
        {!manual && (
          <label>
            US ZIP code
            <input
              required
              value={zip}
              onChange={(e) =>
                setZip(e.target.value.replace(/\D/g, "").slice(0, 5))
              }
              inputMode="numeric"
              autoComplete="postal-code"
              pattern="[0-9]{5}"
              placeholder="32801"
            />
          </label>
        )}
        <div role="status">
          {!manual && validZip && !matched && (
            <small>Looking up your city…</small>
          )}
          {!manual && matched && (
            <small className="pinNote">
              <MapPin size={15} />
              {matched.coords
                ? "Your map pin will show the ZIP area."
                : "ZIP lookup unavailable. Enter your city and region below."}
            </small>
          )}
        </div>
        {(manual || matched) && (
          <div key={manual ? "manual" : zip} className="pair mt-2">
            <label>
              City
              <input
                name="city"
                maxLength={80}
                required
                autoComplete="address-level2"
                defaultValue={manual ? "" : matched?.city}
              />
            </label>
            <label>
              State or region
              <input
                name="state"
                required
                maxLength={60}
                autoComplete="address-level1"
                defaultValue={manual ? "" : matched?.state}
              />
            </label>
          </div>
        )}
        <button
          type="button"
          className="switchArea"
          onClick={() => {
            setManual(!manual);
            setZip("");
            setPlace(undefined);
          }}
        >
          {manual ? "Use a US ZIP code" : "Enter city and region instead"}
        </button>
      </div>
      <fieldset>
        <legend>How will travelers get their gear?</legend>
        <div className="handoffChoice">
          {choices.map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={method === value}
              onClick={() => setMethod(value)}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Hours
        <input name="hours" maxLength={180} defaultValue="By appointment" />
      </label>
      <label className="checkRow">
        <input type="checkbox" required />
        <span>
          I’m 18 or older and agree to the{" "}
          <Link target="_blank" href="/terms">
            Terms
          </Link>{" "}
          and{" "}
          <Link target="_blank" href="/supplier-agreement">
            Supplier Agreement
          </Link>
          . I’ve read the{" "}
          <Link target="_blank" href="/privacy">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      <label className="checkRow">
        <input type="checkbox" name="updates" />
        Send me a setup reminder and monthly performance reports.
      </label>
      {error && (
        <div role="alert" className="text-red-800">
          {error}
        </div>
      )}
      <button
        className="action"
        disabled={busy || !user?.email || (!manual && validZip && !matched)}
      >
        {busy ? "Saving…" : "Continue to gear"} <ArrowRight size={18} />
      </button>
    </form>
  );
}
