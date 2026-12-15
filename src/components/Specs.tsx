"use client";
import { fieldsFor, type Specs } from "@/lib/specs";
import type { Rental } from "@/lib/directory";
export function SpecFields({
  category,
  value,
  onChange,
  items,
}: {
  category: string;
  value: Specs;
  onChange: (v: Specs) => void;
  items?: Rental[];
}) {
  const fields = fieldsFor(category, value.Type);
  function set(key: string, val: string) {
    const updated = { ...value, [key]: val };
    if (!val) delete updated[key];
    const allowed = fieldsFor(category, updated.Type);
    onChange(
      Object.fromEntries(
        Object.entries(updated).filter(
          ([field, v]) =>
            Object.hasOwn(allowed, field) &&
            (!allowed[field].length || allowed[field].includes(v)),
        ),
      ),
    );
  }
  return (
    <div className="specFields">
      {Object.entries(fields).map(([key, choices]) => {
        const options = choices.length
          ? choices
          : [
              ...new Set(
                (items || [])
                  .filter(
                    (i) =>
                      i.category === category &&
                      (!value.Type || value.Type === i.specs?.Type),
                  )
                  .map((i) => i.specs?.[key])
                  .filter((s): s is string => !!s),
              ),
            ].sort();
        if (items && !options.length) return null;
        const numeric = /\((qt|cm|in)\)$/.test(key);
        return (
          <label key={key}>
            {key}
            {choices.length || items ? (
              <select
                aria-label={key}
                value={value[key] || ""}
                onChange={(e) => set(key, e.target.value)}
              >
                <option value="">{items ? "Any" : "Optional"}</option>
                {options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : (
              <input
                value={value[key] || ""}
                maxLength={48}
                type={numeric ? "number" : "text"}
                min={numeric ? 0.01 : undefined}
                max={numeric ? 9999 : undefined}
                step={numeric ? 0.01 : undefined}
                placeholder={
                  key === "Brand" && value.Type === "Cooler"
                    ? "e.g. YETI"
                    : "Optional"
                }
                onChange={(e) => set(key, e.target.value)}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
