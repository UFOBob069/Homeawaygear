"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Map as MapIcon,
  LayoutGrid,
  SlidersHorizontal,
  ArrowUpDown,
  MapPin,
  X,
  Heart,
} from "lucide-react";
import {
  type Host,
  type Rental,
  categories,
  defaultFilters,
  filterRentals,
  type Filters,
} from "@/lib/directory";
import { Navbar } from "./layout/Navbar";
import { Footer } from "./layout/Footer";
import { Modal } from "./ui/Modal";
import { Shop } from "./Shop";
import { Card, Listing } from "./Listing";
import { Search, dates } from "./Search";
import { SpecFields } from "./Specs";
import toast from "react-hot-toast";

const MapView = dynamic(() => import("./Map"), { ssr: false });
const sorts = {
  featured: "Featured",
  low: "Price low to high",
  high: "Price high to low",
  name: "Name A–Z",
};
function FilterDialog({
  shop,
  filters,
  items,
  apply,
  close,
}: {
  filters: Filters;
  items: Rental[];
  shop: boolean;
  apply: (f: Filters) => void;
  close: () => void;
}) {
  const [draft, setDraft] = useState(filters);
  return (
    <Modal onClose={close} label="Filters">
      <form
        className="pad filters"
        onSubmit={(e) => {
          e.preventDefault();
          apply(draft);
          close();
        }}
      >
        <h2>Filters</h2>
        {shop && (
          <>
            <h3>Rental dates</h3>
            <div className="pair">
              <label>
                From
                <input
                  type="date"
                  value={draft.from}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      from: e.target.value,
                      to:
                        e.target.value && draft.to >= e.target.value
                          ? draft.to
                          : "",
                    })
                  }
                />
              </label>
              <label>
                To
                <input
                  type="date"
                  value={draft.to}
                  disabled={!draft.from}
                  min={draft.from}
                  onChange={(e) => setDraft({ ...draft, to: e.target.value })}
                />
              </label>
            </div>
          </>
        )}
        <h3>How to get your gear</h3>
        <div className="flex gap-2">
          {[
            ["", "Either"],
            ["pickup", "Pickup"],
            ["delivery", "Delivery"],
          ].map(([key, label]) => (
            <button
              type="button"
              aria-pressed={draft.method === key}
              className="pill"
              onClick={() => setDraft({ ...draft, method: key })}
              key={key}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="block mt-5">
          Category
          <select
            value={draft.category}
            onChange={(e) =>
              setDraft({ ...draft, category: e.target.value, specs: {} })
            }
          >
            {categories
              .filter(
                ([name]) =>
                  !shop ||
                  name === "All gear" ||
                  items.some((i) => i.category === name),
              )
              .map(([name]) => (
                <option key={name}>{name}</option>
              ))}
          </select>
        </label>
        {draft.category !== "All gear" && (
          <SpecFields
            category={draft.category}
            value={draft.specs}
            items={items}
            onChange={(specs) => setDraft({ ...draft, specs })}
          />
        )}
        <label className="block mt-5">
          Minimum quantity
          <input
            type="number"
            min="1"
            step="1"
            placeholder="Any"
            value={draft.quantity}
            onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
          />
        </label>
        <h3>Daily price</h3>
        <div className="flex gap-4">
          <label>
            Minimum ($)
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={draft.min}
              onChange={(e) => setDraft({ ...draft, min: e.target.value })}
            />
          </label>
          <label>
            Maximum ($)
            <input
              type="number"
              min={draft.min || "0"}
              step="0.01"
              placeholder="Any"
              value={draft.max}
              onChange={(e) => setDraft({ ...draft, max: e.target.value })}
            />
          </label>
        </div>
        <label className="block mt-5">
          Sort by
          <select
            value={draft.sort}
            onChange={(e) => setDraft({ ...draft, sort: e.target.value })}
          >
            {Object.entries(sorts).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <div className="filterActions flex mt-7 justify-between">
          <button
            className="underline"
            type="button"
            onClick={() =>
              setDraft({
                ...filters,
                ...(shop ? { from: "", to: "" } : {}),
                category: "All gear",
                specs: {},
                method: "",
                quantity: "",
                min: "",
                max: "",
                sort: "featured",
              })
            }
          >
            Reset filters
          </button>
          <button className="action">Show results</button>
        </div>
      </form>
    </Modal>
  );
}
function CategoryBar({
  shopItems,
  selected,
  select,
}: {
  shopItems?: Rental[];
  selected: string;
  select: (key: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState([false, true]);
  useEffect(() => {
    const row = ref.current!;
    const check = () =>
      setEdges([
        row.scrollLeft > 3,
        row.scrollWidth - row.clientWidth - row.scrollLeft > 3,
      ]);
    const obs = new ResizeObserver(check);
    obs.observe(row);
    row.addEventListener("scroll", check);
    check();
    return () => {
      obs.disconnect();
      row.removeEventListener("scroll", check);
    };
  }, []);
  useEffect(() => {
    const row = ref.current!,
      child = row.querySelector(
        "button[aria-pressed=true]",
      ) as HTMLButtonElement;
    if (
      child &&
      (child.offsetLeft < row.scrollLeft ||
        child.offsetLeft + child.clientWidth > row.clientWidth + row.scrollLeft)
    )
      row.scrollTo({
        left: child.offsetLeft - row.clientWidth / 2 + child.offsetWidth / 2,
        behavior: "smooth",
      });
  }, [selected]);
  return (
    <div className="categoryBar wrap">
      {edges[0] && (
        <button
          aria-label="Previous categories"
          className="circle prev"
          onClick={() =>
            ref.current?.scrollBy({ left: -430, behavior: "smooth" })
          }
        >
          <ChevronLeft size={18} />
        </button>
      )}
      <div className="cats" ref={ref}>
        {categories
          .filter(
            ([name]) =>
              !shopItems ||
              name === "All gear" ||
              shopItems.some((i) => i.category === name),
          )
          .map(([name, icon]) => (
            <button
              key={name}
              aria-pressed={selected === name}
              onClick={() => select(name)}
            >
              <img alt="" src={"/categories/" + icon + ".webp"} />
              {name}
            </button>
          ))}
      </div>
      {edges[1] && (
        <button
          aria-label="More categories"
          className="circle next"
          onClick={() =>
            ref.current?.scrollBy({ left: 430, behavior: "smooth" })
          }
        >
          <ChevronRight size={18} />
        </button>
      )}
    </div>
  );
}
const storageKey = "homeawaygear:saved";
function readSaved() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(data)) return data as string[];
  } catch {}
  return [];
}
export default function Directory({
  rentals,
  demo,
  host,
  preview = false,
}: {
  rentals: Rental[];
  demo: boolean;
  preview?: boolean;
  host?: Host;
}) {
  const query = useSearchParams();
  const [filters, change] = useState<Filters>({
    ...defaultFilters,
    where: query.get("where") || "",
    what: query.get("what") || "",
    saved: query.get("saved") === "1",
  });
  const [saved, setSaved] = useState<string[]>([]),
    [current, setCurrent] = useState<Rental | undefined>(() =>
      host ? rentals.find((r) => r.id === query.get("item")) : undefined,
    ),
    [modal, setModal] = useState(false),
    [map, setMap] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sync = () => setSaved(readSaved());
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const [scoped, setScoped] = useState<{ place: string; rows: Rental[] }>();
  useEffect(() => {
    const place = filters.where;
    if (
      process.env.NEXT_PUBLIC_DIRECTORY_BACKEND !== "supabase" ||
      !place ||
      host ||
      demo
    )
      return;
    const controller = new AbortController();
    fetch("/api/gear?where=" + encodeURIComponent(place), {
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) return;
        const rows: Rental[] = await r.json();
        if (!controller.signal.aborted && rows.length)
          setScoped({ place, rows });
      })
      .catch(() => {
        /* Keep the initial server snapshot available while offline. */
      });
    return () => controller.abort();
  }, [filters.where, host, demo]);
  const source = scoped?.place === filters.where ? scoped.rows : rentals;
  const results = useMemo(
    () => filterRentals(source, filters, saved, !!host),
    [source, filters, saved, host],
  );
  const show = (next: Filters, scroll = false) => {
    change(next);
    if (scroll)
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      );
  };
  const toggle = (id: string) => {
    const updated = saved.includes(id)
      ? saved.filter((x) => id !== x)
      : [...saved, id];
    setSaved(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {
      toast.error("Saved for this visit only.");
    }
  };
  const [locating, setLocating] = useState(false);
  function nearby() {
    if (!navigator.geolocation)
      return toast.error("Location unavailable. Try a city or ZIP code.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        show({
          ...filters,
          where: "",
          near: { lat: coords.latitude, lng: coords.longitude },
        });
      },
      () => {
        setLocating(false);
        toast.error(
          "We couldn’t get your location. Search by city or ZIP instead.",
        );
      },
      { timeout: 9000, maximumAge: 120000 },
    );
  }
  const hasFilters = !!(
    filters.method ||
    filters.quantity ||
    filters.min ||
    filters.max ||
    Object.keys(filters.specs).length ||
    filters.near
  );
  const active = hasFilters || filters.from || filters.what || filters.where;
  const title = filters.saved
    ? "Saved gear"
    : filters.where
      ? "Gear in " + filters.where
      : filters.category !== "All gear"
        ? filters.category
        : filters.what
          ? "Search results"
          : host
            ? "Gear for rent"
            : "Explore gear";
  return (
    <>
      <Navbar
        saved={filters.saved}
        onExplore={
          host
            ? undefined
            : () => {
                show(defaultFilters);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
        }
        onSaved={
          host
            ? undefined
            : () => show({ ...defaultFilters, saved: !filters.saved }, true)
        }
      />
      <main>
        {host ? (
          <Shop
            host={host}
            preview={preview}
            filters={filters}
            count={rentals.length}
          />
        ) : (
          <section className="hero">
            <div className="heroArt" />
            <div className="heroContent">
              <h1>
                Pack light.{" "}
                <span>
                  Rent local.
                  <svg
                    viewBox="0 0 280 16"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 13Q96 -7 264 6Q296 12 258 12Q103 5 8 16Z"
                      fill="currentColor"
                    />
                  </svg>
                </span>
              </h1>
              <p>Rent travel gear from local suppliers at your destination.</p>
              <Search
                key={JSON.stringify(filters)}
                filters={filters}
                apply={(f) => show(f, true)}
                rentals={rentals}
              />
            </div>
          </section>
        )}
        <section ref={resultsRef} className="results">
          <CategoryBar
            shopItems={host ? rentals : undefined}
            selected={filters.category}
            select={(category) =>
              show({ ...filters, category, what: "", specs: {} })
            }
          />
          <div className="wrap">
            <div className="toolbar">
              <div className="titleBlock">
                <h2>{title}</h2>
                {demo && (
                  <span
                    className="demo"
                    title="Illustrative rentals for previewing the directory"
                  >
                    {preview ? "Your draft listings" : "Sample listings"}
                  </span>
                )}
              </div>
              <div className="tools">
                <label className="sorter">
                  <ArrowUpDown size={16} />
                  <span>
                    {filters.sort === "featured"
                      ? "Sort"
                      : sorts[filters.sort as keyof typeof sorts]}
                  </span>
                  <select
                    aria-label="Sort gear"
                    value={filters.sort}
                    onChange={(e) => show({ ...filters, sort: e.target.value })}
                  >
                    {Object.entries(sorts).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="pill"
                  onClick={() => setModal(true)}
                  aria-pressed={hasFilters}
                >
                  <SlidersHorizontal size={17} />
                  Filters
                </button>
                <button
                  className="pill"
                  aria-pressed={map}
                  onClick={() => setMap(!map)}
                >
                  {map ? (
                    <>
                      <LayoutGrid size={17} />
                      Grid<span>view</span>
                    </>
                  ) : (
                    <>
                      <MapIcon size={17} />
                      Map<span>view</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            {map && (
              <div className="mapOptions">
                {filters.near ? (
                  <>
                    <label>
                      Within{" "}
                      <select
                        value={filters.radius}
                        onChange={(e) =>
                          show({ ...filters, radius: Number(e.target.value) })
                        }
                      >
                        {[5, 10, 25, 50, 100, 250].map((r) => (
                          <option key={r} value={r}>
                            {r} miles
                          </option>
                        ))}
                      </select>{" "}
                      of me
                    </label>
                    <button
                      className="underline"
                      onClick={() => show({ ...filters, near: undefined })}
                    >
                      Remove location
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="pill"
                      onClick={nearby}
                      disabled={locating}
                    >
                      <MapPin size={16} />
                      {locating ? "Locating…" : "Near me"}
                    </button>
                    <small>
                      Tap a gear icon to see listings. Your location stays on
                      this device.
                    </small>
                  </>
                )}
              </div>
            )}
            {active && (
              <div className="applied">
                {[
                  filters.near && "Within " + filters.radius + " mi",
                  ...Object.values(filters.specs),
                  filters.quantity && "Qty " + filters.quantity + "+",
                  filters.what,
                  dates(filters),
                  filters.method,
                  filters.min && "From $" + filters.min,
                  filters.max && "Up to $" + filters.max,
                ]
                  .filter(Boolean)
                  .map((s, i) => (
                    <span key={i}>{s}</span>
                  ))}
                <button onClick={() => show(defaultFilters)}>
                  <X size={14} />
                  Clear search
                </button>
              </div>
            )}
            {results.length ? (
              <div className={map ? "split" : ""}>
                {map && (
                  <aside className="mapBox">
                    {results.some((i) => i.host.coordinates) ? (
                      <MapView items={results} onOpen={setCurrent} />
                    ) : (
                      <p>No supplier pins for these listings yet.</p>
                    )}
                    <small>
                      Approximate service areas.{" "}
                      {results.some((i) => !i.host.coordinates) &&
                        "Suppliers without a pin appear in the list only."}
                    </small>
                  </aside>
                )}
                <div className="cards">
                  {results.map((item) => (
                    <Card
                      key={item.id}
                      item={item}
                      open={() => setCurrent(item)}
                      saved={saved.includes(item.id)}
                      toggle={() => toggle(item.id)}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="empty">
                {filters.saved && <Heart />}
                <h3>
                  {filters.saved && !saved.length
                    ? "Save gear for your trip"
                    : !rentals.length
                      ? "No gear listed yet"
                      : "No matching gear"}
                </h3>
                <p>
                  {filters.saved && !saved.length
                    ? "Tap the heart on a listing to save it on this device."
                    : !rentals.length
                      ? "Check back soon or be the first to list your gear."
                      : "Try a different city, item or price range."}
                </p>
                {!!rentals.length && (
                  <button
                    className="action"
                    onClick={() => show(defaultFilters)}
                  >
                    Explore all gear
                  </button>
                )}
              </div>
            )}
            {!host && (
              <section className="hostAd">
                <div>
                  <h2>Have gear to share?</h2>
                  <p>
                    List from $5 a month or $50 a year. Talk to travelers
                    directly and keep 100% of your rental fees.
                  </p>
                </div>
                <Link className="action" href="/hosts">
                  List your gear <ArrowRight size={18} />
                </Link>
              </section>
            )}
          </div>
        </section>
      </main>
      <Footer />
      {modal && (
        <FilterDialog
          shop={!!host}
          items={rentals}
          filters={filters}
          apply={show}
          close={() => setModal(false)}
        />
      )}
      {current && (
        <Listing
          preview={preview}
          filters={filters}
          item={current}
          saved={saved.includes(current.id)}
          toggle={() => toggle(current.id)}
          close={() => setCurrent(undefined)}
        />
      )}
    </>
  );
}
