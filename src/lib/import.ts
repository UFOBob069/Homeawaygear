import { CATEGORIES } from "@/types";
export const template =
  "name,category,quantity,daily_price,description\r\nBeach chair,Beach,4,12,Folding chair\r\n";
export function parseCSV(csv: string, header: string) {
  if (csv.length > 300000) throw Error("Choose a CSV under 300 KB.");
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  csv = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') {
      if (quoted && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(field.trim());
      field = "";
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else field += c;
  }
  if (quoted || rows.shift()?.join(",").toLowerCase() !== header)
    throw Error(
      "Check the column headers and quotation marks against the template.",
    );
  return rows;
}
export function parseInventory(csv: string) {
  const rows = parseCSV(csv, template.split("\r")[0]);
  if (rows.length < 1 || rows.length > 100)
    throw Error("Include 1 to 100 gear types.");
  return rows.map(([name, type, q, price, description, ...extra], i) => {
    const category = CATEGORIES.find(
      (c) => c.toLowerCase() === type?.toLowerCase(),
    );
    if (
      !name ||
      name.length > 120 ||
      !category ||
      !/^\d{1,6}$/.test(q) ||
      Number(q) < 1 ||
      Number(q) > 100000 ||
      description === undefined ||
      description.length > 2000 ||
      extra.length ||
      (price && !/^\d{1,6}(\.\d{1,2})?$/.test(price))
    )
      throw Error(
        "Check the name, category, quantity, rate and description in row " +
          (i + 2) +
          ".",
      );
    return {
      name,
      category,
      quantity: Number(q),
      dailyPrice: price ? Number(price) : null,
      description,
      photos: [],
      specs: {},
      bundleTags: [],
      blockedFrom: "",
      blockedTo: "",
    };
  });
}
