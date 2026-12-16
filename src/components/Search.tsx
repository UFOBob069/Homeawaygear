"use client";
import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { format, parseISO } from "date-fns";
import {
  MapPin,
  CalendarDays,
  Search as Magnifier,
  Backpack,
  X,
} from "lucide-react";
import { type Rental, type Filters, city } from "@/lib/directory";
import { Modal } from "./ui/Modal";
import { SpeakSearch } from "./SpeakSearch";

export function dates(f: Filters) {
  const show = (d: string) => format(parseISO(d), "MMM d");
  return f.from
    ? show(f.from) + (f.to && f.from !== f.to ? " – " + show(f.to) : "")
    : "";
}
export function Search({
  rentals,
  filters,
  apply,
}: {
  rentals: Rental[];
  filters: Filters;
  apply: (next: Filters) => void;
}) {
  const [draft, setDraft] = useState(filters);
  const [field, setField] = useState(""),
    [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const outside = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setField("");
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);
  const set = (key: string, value: string) =>
    setDraft({ ...draft, [key]: value });
  const inputs = (["where", "what"] as const).map((key) => {
    const place = key === "where",
      val = draft[key];
    const options = [
      ...new Set(
        rentals.flatMap((i) =>
          place
            ? /^\d/.test(val.trim())
              ? i.host.zipCodes
              : [city(i.host)]
            : [i.name, ...(i.specs?.Type ? [i.specs.Type] : [])],
        ),
      ),
    ]
      .filter((s) => s.toLowerCase().includes(val.trim().toLowerCase()))
      .slice(0, 5);
    const Icon = place ? MapPin : Backpack;
    return (
      <div className={"segment " + key} key={key}>
        <Icon size={23} />
        <label>
          {place ? "Where" : "What"}
          <input
            aria-label={place ? "Destination" : "Gear"}
            autoComplete="off"
            placeholder={place ? "City or ZIP code" : "What do you need?"}
            value={val}
            onFocus={() => setField(key)}
            onClick={() => setField(key)}
            onChange={(e) => {
              setField(key);
              set(key, e.target.value);
            }}
          />
        </label>
        {val && (
          <button
            type="button"
            aria-label={"Clear " + key}
            onClick={() => {
              set(key, "");
              setField(key);
            }}
          >
            <X size={15} />
          </button>
        )}
        {field === key && options.length > 0 && (
          <div className="pop suggest">
            <strong>{place ? "Destinations" : "Gear ideas"}</strong>
            {options.map((str) => (
              <button
                key={str}
                type="button"
                onClick={() => {
                  set(key, str);
                  setField("");
                }}
              >
                <Icon size={18} />
                {str}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  });
  const calendar = (
    <div className="segment when">
      <CalendarDays size={22} />
      <button
        className="whenbtn"
        type="button"
        onClick={() => setField(field === "dates" ? "" : "dates")}
      >
        When<span>{dates(draft) || "Add dates"}</span>
      </button>
      {field === "dates" && (
        <div className="pop calendar">
          <DayPicker
            mode="range"
            startMonth={new Date()}
            defaultMonth={draft.from ? parseISO(draft.from) : undefined}
            disabled={{ before: new Date() }}
            selected={
              draft.from
                ? {
                    from: parseISO(draft.from),
                    to: draft.to ? parseISO(draft.to) : undefined,
                  }
                : undefined
            }
            onSelect={(range) => {
              const toISO = (d?: Date) => (d ? format(d, "yyyy-MM-dd") : "");
              setDraft({
                ...draft,
                from: toISO(range?.from),
                to: toISO(range?.to),
              });
            }}
          />
          <div className="flex justify-between items-center mt-2">
            <button
              className="underline"
              type="button"
              onClick={() => setDraft({ ...draft, from: "", to: "" })}
            >
              Clear dates
            </button>
            <button
              type="button"
              className="action"
              onClick={() => setField("")}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
  const form = (
    <form
      ref={box}
      role="search"
      className="searchBar"
      onKeyDown={(e) => {
        if (e.key === "Escape") setField("");
      }}
      onSubmit={(e) => {
        e.preventDefault();
        setField("");
        setOpen(false);
        apply({
          ...draft,
          where: draft.where.trim(),
          what: draft.what.trim(),
          saved: false,
          category: "All gear",
          specs: {},
          near: undefined,
        });
      }}
    >
      {inputs[0]}
      {inputs[1]}
      {calendar}
      <button type="submit" className="go" aria-label="Search gear">
        <Magnifier size={23} strokeWidth={2.6} />
        <span>Search</span>
      </button>
    </form>
  );
  return (
    <div className="searchBox">
      <div className="desktopSearch">{!open && form}</div>
      <button className="smallSearch" onClick={() => setOpen(true)}>
        <span>
          <b>{filters.where || "Where are you going?"}</b>
          <small>
            {filters.what || "Any gear"} · {dates(filters) || "Any dates"}
          </small>
        </span>
        <span className="go">
          <Magnifier size={21} />
        </span>
      </button>
      <SpeakSearch rentals={rentals} apply={apply} />
      {open && (
        <Modal
          label="Search gear"
          onClose={() => {
            setOpen(false);
            setField("");
          }}
        >
          <div className="pad mobileForm">
            <h2>Find gear</h2>
            {form}
          </div>
        </Modal>
      )}
    </div>
  );
}
