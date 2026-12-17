import { inSeason } from "./shop";
import { searchableSpecs, type Specs } from "./specs";
import type { Category } from "@/types";
export const categories = [
  ["All gear", "all"],
  ["Baby & kids", "baby"],
  ["Beach", "beach"],
  ["Water sports", "water"],
  ["Camping", "camp"],
  ["Bikes", "bike"],
  ["Winter sports", "ski"],
  ["Mobility", "mobility"],
  ["Outdoors", "cooler"],
  ["Home", "home"],
  ["Photography", "camera"],
  ["Events", "party"],
] as const;
export const categoryNames = categories
  .slice(1)
  .map(([label]) => label) as Category[];

export type LocationPin = { lat: number; lng: number };
export type Handoff = "both" | "delivery" | "pickup" | "ask";
export type Host = {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  zipCodes: string[];
  coordinates?: LocationPin;
  radius: number;
  website?: string;
  logo?: string;
  cover?: string;
  about: string;
  notes: string;
  handoff: Handoff;
  pickupHours?: string;
  deliveryHours?: string;
  sample?: boolean;
};
export type Rental = {
  id: string;
  name: string;
  description: string;
  category: string;
  photos: string[];
  price: number | null;
  quantity: number;
  host: Host;
  specs?: Specs;
  tags: string[];
  soldOut?: boolean;
  season?: number[];
  blockedFrom?: string;
  blockedTo?: string;
};
export const city = (h: Host) => [h.city, h.state].filter(Boolean).join(", ");
export function method(h: Host) {
  return {
    both: "Pickup or delivery",
    delivery: "Delivery only",
    pickup: "Pickup only",
    ask: "Arrange with supplier",
  }[h.handoff];
}
export const money = (price: number) =>
  "$" + (Number.isInteger(price) ? price : price.toFixed(2));

export function categorize(category: string, name: string) {
  if (categories.some(([label]) => label === category)) return category;
  const text = name.toLowerCase();
  if (/surf|kayak|paddle|canoe|snorkel/.test(text)) return "Water sports";
  if (/bike|bicycle|cruiser/.test(text)) return "Bikes";
  if (/snow|ski\b/.test(text)) return "Winter sports";
  if (/camp|tent|hiking/.test(text)) return "Camping";
  if (/camera|lens/.test(text)) return "Photography";
  if (/baby|family|crib|stroller|car seat/i.test(category + " " + name))
    return "Baby & kids";
  if (/beach/i.test(category)) return "Beach";
  if (/mobility/i.test(category)) return "Mobility";
  if (/comfort|home/i.test(category)) return "Home";
  if (/events/i.test(category)) return "Events";
  return "Outdoors";
}

export const defaultFilters = {
  where: "",
  what: "",
  from: "",
  to: "",
  category: "All gear",
  method: "",
  max: "",
  min: "",
  quantity: "",
  sort: "featured",
  near: undefined as LocationPin | undefined,
  radius: 25,
  specs: {} as Specs,
  saved: false,
};
export type Filters = typeof defaultFilters;
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[,\s]+/g, " ")
    .trim();
}
export function miles(a: LocationPin, b: LocationPin) {
  const r = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) *
      Math.cos(b.lat * r) *
      Math.sin(((a.lng - b.lng) * r) / 2) ** 2;
  return 7918 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function filterRentals(
  all: Rental[],
  f: Filters,
  saved: string[],
  shop = false,
) {
  const loc = normalize(f.where);
  const [place, region] = f.where.split(",", 2).map(normalize);
  // Keep the same partial city matching when a traveler adds the state.
  const cityInRegion =
    place &&
    region &&
    !all.some(
      ({ host }) =>
        normalize(host.city) === place && normalize(host.state) === region,
    );
  const alternatives = normalize(f.what)
    .split(" or ")
    .map((phrase) => phrase.split(" ").map((w) => w.replace(/s$/, "")));
  const results = all.filter((item) => {
    if (item.soldOut && (!(shop || f.saved) || f.from || f.quantity))
      return false;
    if (!inSeason(item.season, f.from, f.to)) return false;
    const h = item.host;
    if (f.near && (!h.coordinates || miles(f.near, h.coordinates) > f.radius))
      return false;
    if (
      Object.entries(f.specs).some(
        ([key, val]) => item.specs?.[key]?.toLowerCase() !== val.toLowerCase(),
      )
    )
      return false;
    if (f.saved && !saved.includes(item.id)) return false;
    if (f.category !== "All gear" && f.category !== item.category) return false;
    if (f.quantity && item.quantity < Number(f.quantity)) return false;
    if (f.method && h.handoff !== "both" && h.handoff !== f.method)
      return false;
    if (f.min && (item.price == null || item.price < Number(f.min)))
      return false;
    if (f.max && (item.price == null || item.price > Number(f.max)))
      return false;
    if (
      f.from &&
      item.blockedFrom &&
      item.blockedTo &&
      (f.to || f.from) >= item.blockedFrom &&
      f.from <= item.blockedTo
    )
      return false;
    if (
      loc &&
      !(/^\d{5}(-\d{4})?$/.test(loc)
        ? h.zipCodes.some((zip) => zip.slice(0, 5) === loc.slice(0, 5))
        : cityInRegion
          ? normalize(h.city).includes(place) && normalize(h.state) === region
          : loc.length === 2
            ? [h.state, h.city].some((s) => normalize(s) === loc)
            : normalize(city(h)).includes(loc))
    )
      return false;
    const text = normalize(
      [
        item.name,
        item.category,
        item.description,
        h.name,
        searchableSpecs(item.specs),
        ...item.tags,
      ].join(" "),
    );
    return alternatives.some((words) => words.every((w) => text.includes(w)));
  });
  if (f.sort === "low" || f.sort === "high") {
    results.sort((a, b) =>
      a.price === null
        ? b.price === null
          ? 0
          : 1
        : b.price === null
          ? -1
          : (a.price - b.price) * (f.sort === "low" ? 1 : -1),
    );
  } else if (f.sort === "name")
    results.sort((a, b) => a.name.localeCompare(b.name));
  else if (f.near)
    results.sort(
      (a, b) =>
        miles(f.near!, a.host.coordinates!) -
        miles(f.near!, b.host.coordinates!),
    );
  return results;
}
