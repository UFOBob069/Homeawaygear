"use client";
import { months, seasonLabel } from "@/lib/shop";
import { Bulk } from "@/components/Bulk";
import { track } from "@/lib/analytics";
import { useState } from "react";
import Link from "next/link";
import { useAuth, useProvider, useProviderItems } from "@/lib/hooks";
import { hostRequest, upload } from "@/lib/host-client";
import { CATEGORIES, type ProviderItem } from "@/types";
import { categorize, money } from "@/lib/directory";
import { limitFor } from "@/lib/plans";
import { Modal } from "@/components/ui/Modal";
import { Plus, Trash2 } from "lucide-react";
import { SpecFields } from "@/components/Specs";
import { HostProgress } from "@/components/HostProgress";
import type { Specs } from "@/lib/specs";
import toast from "react-hot-toast";

export default function Gear() {
  const { user } = useAuth(),
    { provider } = useProvider(user?.uid),
    { items, loading } = useProviderItems(provider?.id);
  const [item, setItem] = useState<ProviderItem | null>(),
    [busy, setBusy] = useState(false);
  const [category, setCategory] = useState(""),
    [specs, setSpecs] = useState<Specs>({});
  function begin(i: ProviderItem | null) {
    setCategory(i ? categorize(i.category, i.name) : "");
    setSpecs(i?.specs || {});
    setItem(i);
  }
  const limit = limitFor(provider?.plan);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget),
      v = (name: string) => String(form.get(name) || "").trim();
    try {
      const files = (form.getAll("photos") as File[]).filter((f) => f.size);
      if (files.length + form.getAll("keep").length > 10)
        throw Error("Use up to ten photos.");
      const photos: string[] = [];
      for (const file of files) photos.push(await upload(file));
      await hostRequest("items", {
        id: item?.id,
        item: {
          name: v("name"),
          description: v("description"),
          category: v("category"),
          specs: Object.fromEntries(
            Object.entries(specs)
              .map(([k, v]) => [k, v.trim()])
              .filter(([, v]) => !!v),
          ),
          dailyPrice: v("price") ? Number(v("price")) : null,
          quantity: Number(v("quantity")),
          soldOut: form.has("soldOut"),
          season: form.getAll("months").map(Number),
          blockedFrom: v("from"),
          blockedTo: v("to"),
          bundleTags: v("tags")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          photos: [...form.getAll("keep"), ...photos],
        },
      });
      if (!items.length) track("first_item");
      toast.success("Gear saved");
      setItem(undefined);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function availability(i: ProviderItem) {
    setBusy(true);
    try {
      await hostRequest("items", { id: i.id, soldOut: !i.soldOut });
      toast.success(i.soldOut ? "Back in search" : "Marked sold out");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(i: ProviderItem) {
    if (!confirm("Delete " + i.name + "?")) return;
    try {
      await hostRequest("items", { id: i.id, remove: true });
      toast.success("Listing removed");
      if (items.length === 1) {
        setCategory("");
        setSpecs({});
      }
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  if (!provider || loading) return <p>Loading your gear…</p>;
  const first = !items.length && !provider.published;
  const form = (
    <form
      className={first ? "quickSetup formFields" : "pad formFields"}
      onSubmit={save}
    >
      {first ? (
        <>
          <HostProgress step={3} />
          <div>
            <h1>Add your first listing</h1>
            <p>
              Start with a name and category. You can finish the rest later.
            </p>
          </div>
        </>
      ) : (
        <h2>{item ? "Edit gear" : "Add gear"}</h2>
      )}
      <label>
        Gear name
        <input
          name="name"
          required
          maxLength={120}
          placeholder="Folding beach chair"
          defaultValue={item?.name}
        />
      </label>
      <label>
        Category
        <select
          name="category"
          aria-label="Category"
          required
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setSpecs({});
          }}
        >
          <option value="" disabled>
            Choose a category
          </option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <div className="pair">
        <label>
          Daily price ($)
          <input
            type="number"
            name="price"
            min="0"
            step="0.01"
            placeholder="By quote"
            defaultValue={item?.dailyPrice ?? ""}
          />
        </label>
        <label>
          Units owned
          <input
            type="number"
            name="quantity"
            min="1"
            step="1"
            required
            defaultValue={item?.quantity || 1}
          />
        </label>
      </div>
      {item?.photos.map((src) => (
        <label key={src}>
          <input type="checkbox" name="keep" value={src} defaultChecked /> Keep
          photo
          <img src={src} alt="" />
        </label>
      ))}
      <label>
        Photos (up to 10, JPG, PNG or WebP, up to 24 MB each)
        <input
          type="file"
          name="photos"
          accept="image/jpeg,image/png,image/webp"
          multiple
        />
      </label>
      <details open={!first}>
        <summary>Searchable details & description</summary>
        <SpecFields category={category} value={specs} onChange={setSpecs} />
        <label>
          Description
          <textarea name="description" defaultValue={item?.description} />
        </label>
        <label>
          Search tags (comma separated)
          <input name="tags" defaultValue={item?.bundleTags.join(", ")} />
        </label>
      </details>
      <label className="stockCheck">
        <input type="checkbox" name="soldOut" defaultChecked={item?.soldOut} />{" "}
        Sold out for now
      </label>
      <small>
        Sold-out gear stays on your shop and drops out of general search. Update
        it here when it’s back.
      </small>
      <details open={!!item?.season?.length}>
        <summary>Rental season</summary>
        <p>
          Select the months you rent this out each year. Leave all unchecked for
          year-round rentals.
        </p>
        <div className="seasonPicker">
          {months.map((m, i) => (
            <label key={m}>
              <input
                type="checkbox"
                name="months"
                value={i + 1}
                defaultChecked={item?.season?.includes(i + 1)}
              />
              {m}
            </label>
          ))}
        </div>
      </details>
      <details open={!!item?.blockedFrom}>
        <summary>Block unavailable dates</summary>
        <div className="pair">
          <label>
            From
            <input type="date" name="from" defaultValue={item?.blockedFrom} />
          </label>
          <label>
            Through
            <input type="date" name="to" defaultValue={item?.blockedTo} />
          </label>
        </div>
        <p>
          Block one period when all units are unavailable. Clear both dates to
          remove it.
        </p>
      </details>
      <button disabled={busy} className="action">
        {busy ? "Saving…" : first ? "Save first listing" : "Save gear"}
      </button>
    </form>
  );
  if (first)
    return (
      <>
        <div className="quickSetup bulkIntro">
          <Bulk first remaining={limit} live={false} />
          <Link className="textLink" href="/support?kind=setup">
            Get setup help
          </Link>
        </div>
        {form}
      </>
    );
  return (
    <>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1>Your gear</h1>
        <Link className="textLink" href="/preview">
          Preview storefront
        </Link>
        {items.length < limit && (
          <Bulk remaining={limit - items.length} live={provider.published} />
        )}
        {items.length < limit ? (
          <button className="action" onClick={() => begin(null)}>
            <Plus size={18} />
            Add gear
          </button>
        ) : (
          <Link className="action" href="/dashboard/billing">
            Change plan
          </Link>
        )}
      </div>
      <p className="mt-3">
        {items.length} of {Number.isFinite(limit) ? limit : "unlimited"} gear
        types. List matching units together under one quantity.
      </p>
      {!provider?.published && (
        <p className="notice">
          {process.env.NEXT_PUBLIC_HOST_BILLING === "enabled"
            ? "Your draft is ready. Verify your email, then choose your plan or apply a promo code in Billing."
            : "Draft saved. Your gear stays private until paid publishing opens."}{" "}
          <Link className="underline" href="/dashboard/billing">
            Publish your gear
          </Link>
          .
        </p>
      )}
      <div className="inventory">
        {[...items]
          .sort(
            (a, b) =>
              a.createdAt.toMillis() - b.createdAt.toMillis() ||
              a.id.localeCompare(b.id),
          )
          .map((i, idx) => (
            <section key={i.id}>
              {i.photos[0] && <img src={i.photos[0]} alt="" />}
              <h3>{i.name}</h3>
              <p>
                {i.quantity || 1} {(i.quantity || 1) === 1 ? "unit" : "units"} ·{" "}
                {i.dailyPrice == null ? "Quote" : money(i.dailyPrice) + "/day"}
              </p>
              <p>
                {i.soldOut ? "Sold out" : "Confirm with supplier"} ·{" "}
                {seasonLabel(i.season)}
              </p>
              {idx >= limit && <p>Hidden by plan limit</p>}
              <div className="flex flex-wrap gap-2 items-center justify-between mt-3">
                <button
                  className="textLink"
                  disabled={busy}
                  onClick={() => availability(i)}
                >
                  {i.soldOut ? "Mark back in stock" : "Mark sold out"}
                </button>
                <button className="pill" onClick={() => begin(i)}>
                  Edit
                </button>
                <button
                  aria-label={"Delete " + i.name}
                  onClick={() => remove(i)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </section>
          ))}
      </div>
      {item !== undefined && (
        <Modal label="Gear details" onClose={() => setItem(undefined)}>
          {form}
        </Modal>
      )}
    </>
  );
}
