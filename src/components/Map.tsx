"use client";
import { useRef, useEffect } from "react";
import L from "leaflet";
import {
  type Rental,
  type LocationPin,
  money,
  city,
  method,
  categories,
} from "@/lib/directory";
const attribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export default function MapView({
  items,
  onOpen,
  pick,
  onPick,
}: {
  items?: Rental[];
  onOpen?: (item: Rental) => void;
  pick?: LocationPin;
  onPick?: (p: LocationPin) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const map = L.map(el.current!, {
      scrollWheelZoom: false,
      worldCopyJump: true,
    }).setView([39, -98], 3);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution,
    }).addTo(map);
    if (onPick) {
      if (pick) {
        L.circleMarker(pick, { color: "#f35438", fillOpacity: 0.8 }).addTo(map);
        map.setView(pick, 12);
      }
      map.on("click", (e) =>
        onPick({
          lat: +e.latlng.lat.toFixed(3),
          lng: +e.latlng.wrap().lng.toFixed(3),
        }),
      );
    }
    const groups = new Map<string, Rental[]>();
    for (const item of items || []) {
      const pin = item.host.coordinates;
      if (!pin) continue;
      const key = pin.lat + "," + pin.lng;
      groups.set(key, [...(groups.get(key) || []), item]);
    }
    const pins: LocationPin[] = [];
    for (const group of groups.values()) {
      const pin = group[0].host.coordinates!;
      pins.push(pin);
      const el = document.createElement("div");
      el.className = "pinList";
      const title = document.createElement("b");
      title.textContent = city(group[0].host);
      el.append(title);
      group.forEach((item) => {
        const btn = document.createElement("button");
        const photo = document.createElement("img");
        photo.alt = "";
        photo.src =
          item.photos[0] ||
          "/categories/" +
            (categories.find(([label]) => label === item.category)?.[1] ||
              "all") +
            ".webp";
        const details = document.createElement("span"),
          name = document.createElement("b"),
          caption = document.createElement("small");
        name.textContent = item.name;
        caption.textContent =
          (item.price == null ? "Ask for price" : money(item.price) + "/day") +
          " · " +
          method(item.host);
        details.append(name, caption);
        btn.append(photo, details);
        btn.onclick = () => onOpen?.(item);
        el.append(btn);
      });
      const marker = document.createElement("div");
      marker.className = "pinIcons";
      const labels = [...new Set(group.map((i) => i.category))];
      for (const label of labels.slice(0, 2)) {
        const img = document.createElement("img");
        img.src =
          "/categories/" +
          (categories.find((c) => c[0] === label)?.[1] || "all") +
          ".webp";
        img.alt = label;
        marker.append(img);
      }
      if (group.length > 1) {
        const count = document.createElement("b");
        count.textContent = String(group.length);
        marker.append(count);
      }
      const icon = L.divIcon({
        className: "mapPin",
        html: marker,
        iconSize: [labels.length > 1 ? 72 : 48, 48],
        popupAnchor: [0, -20],
      });
      const titleText =
        city(group[0].host) +
        " · " +
        labels.join(", ") +
        " · " +
        group.length +
        " " +
        (group.length === 1 ? "item" : "items");
      const mark = L.marker(pin, { icon, title: titleText, riseOnHover: true })
        .addTo(map)
        .bindPopup(el, {
          maxWidth: 255,
          minWidth: 198,
          autoPanPadding: [14, 22],
        });
      mark.getElement()?.setAttribute("aria-label", titleText);
    }
    if (pins.length)
      map.fitBounds(L.latLngBounds(pins), { padding: [50, 45], maxZoom: 12 });
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(el.current!);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, [items, onOpen, onPick, pick]);
  return (
    <div
      className="mapPane"
      ref={el}
      aria-label={
        onPick
          ? "Choose an approximate service area"
          : "Map of supplier locations"
      }
    />
  );
}
