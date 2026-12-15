"use client";
import { useRef, useEffect } from "react";
import L from "leaflet";
import { type Rental, type LocationPin, money, city } from "@/lib/directory";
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
        btn.textContent =
          item.name +
          " · " +
          (item.price == null ? "Ask" : money(item.price) + "/day");
        btn.onclick = () => onOpen?.(item);
        el.append(btn);
      });
      const price = group[0].price;
      const label =
        group.length > 1
          ? group.length + " items"
          : price == null
            ? "View"
            : money(price);
      const icon = L.divIcon({
        className: "mapPin",
        html: label,
        iconSize: [76, 34],
      });
      L.marker(pin, { icon, title: city(group[0].host) })
        .addTo(map)
        .bindPopup(el);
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
        onPick ? "Choose an approximate service area" : "Map of host locations"
      }
    />
  );
}
