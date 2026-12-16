import winkNLP from "wink-nlp";
import english from "wink-eng-lite-web-model";
import { parse } from "chrono-node/en";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import {
  categoryNames,
  defaultFilters,
  type Filters,
  type Rental,
} from "./directory";
import { fieldsFor } from "./specs";

// Load the English language model only for a conversational search. The
// transcript and the visitor's local calendar stay in the browser.
const nlp = winkNLP(english, ["sbd", "pos"]);
const gearNouns = new Set(
  categoryNames.flatMap((category) =>
    fieldsFor(category).Type.map((name) =>
      name.toLowerCase().split(" ").at(-1)!.replace(/s$/, ""),
    ),
  ),
);
const isGear = (word: string) =>
  gearNouns.has(word.toLowerCase().replace(/s$/, ""));
const counts = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const tens = [
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];
const spokenNumber = new RegExp(
  "\\b(?:" +
    tens.join("|") +
    ")(?:[- ](?:" +
    counts.slice(1, 10).join("|") +
    "))?\\b|\\b(?:" +
    counts.join("|") +
    ")\\b",
  "gi",
);
const digits = (value: string) =>
  value.replace(spokenNumber, (n) => {
    const [a, b] = n.toLowerCase().split(/[ -]/);
    return String(
      counts.includes(a)
        ? counts.indexOf(a)
        : (tens.indexOf(a) + 2) * 10 + (b ? counts.indexOf(b) : 0),
    );
  });
const states: Record<string, string> = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  DC: "District of Columbia",
  FL: "Florida",
  GA: "Georgia",
  HI: "Hawaii",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
};
const stateCode = (name: string) =>
  Object.keys(states).find(
    (k) =>
      k === name.toUpperCase() ||
      states[k].toLowerCase() === name.toLowerCase(),
  );
const day = (date: Date) => format(date, "yyyy-MM-dd");
const tidy = (v: string) =>
  v.replace(/\s+/g, " ").replace(/^[\s.,?!-]+|[\s.,?!-]+$/g, "");
const escapeRegex = (text: string) =>
  text.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");

function splitDates(text: string, today: Date, f: Filters) {
  text = text
    .replace(
      /\b(?:this )?(?:upcoming|coming) (weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,
      "this $1",
    )
    .replace(/\bfor the week\b/gi, "this week")
    .replace(
      /\b(?:through|until) (?:the )?(\d{1,2})(?:st|nd|rd|th)?\b/gi,
      "to $1",
    );
  text = text.replace(
    /\bfor ([a-z-]+(?: [a-z]+)?) (days?|nights?)\b/gi,
    digits,
  );
  const duration = text.match(/\bfor (\d{1,2}) (days?|nights?)\b/i);
  if (duration) text = text.replace(duration[0], " ");
  const hits = parse(text, today, { forwardDate: true }).filter(
    (hit) =>
      !/^(?:for\s+)?\d+\s+(days?|nights?)$/i.test(hit.text) &&
      (hit.start.isCertain("day") ||
        hit.start.isCertain("weekday") ||
        hit.start.isCertain("month") ||
        /\b(today|tomorrow|week|weekend|month)\b/i.test(hit.text)),
  );
  const first = hits[0];
  if (!first) return text;
  let start = first.start.date();
  let end = first.end?.date() ?? hits[1]?.start.date() ?? start;
  if (duration && !first.end && Number(duration[1]) > 0) {
    end = addDays(
      start,
      Number(duration[1]) - (/day/i.test(duration[2]) ? 1 : 0),
    );
  } else if (/\bweekend\b/i.test(first.text)) {
    // Keep the remaining days of this weekend when searching on Sat/Sun.
    if ([0, 6].includes(today.getDay()) && !/next/i.test(first.text))
      start = today;
    end = addDays(start, start.getDay() === 0 ? 0 : 1);
  } else if (/^(?:this|next) week$/i.test(first.text)) {
    start = startOfWeek(/^this/i.test(first.text) ? today : addDays(today, 7), {
      weekStartsOn: 1,
    });
    end = endOfWeek(start, { weekStartsOn: 1 });
  } else if (
    /^(?:this|next) month$/i.test(first.text) ||
    (first.start.isCertain("month") &&
      !first.start.isCertain("day") &&
      !first.end)
  ) {
    if (/^this month$/i.test(first.text)) start = today;
    if (/^next month$/i.test(first.text)) start = addMonths(today, 1);
    start = startOfMonth(start);
    end = endOfMonth(start);
  }
  if (day(start) < day(today) && day(end) >= day(today)) start = today;
  f.from = day(start);
  f.to = day(end) < f.from ? f.from : day(end);
  for (const hit of hits.slice(0, 2).reverse())
    text =
      text.slice(0, hit.index) + " " + text.slice(hit.index + hit.text.length);
  return tidy(text);
}

function location(text: string, rentals: Rental[], f: Filters) {
  const cities = [
    ...new Set(rentals.map((item) => item.host.city.trim()).filter(Boolean)),
  ].sort((a, b) => b.length - a.length);
  for (const city of cities) {
    if (city.length < 2 || !text.toLowerCase().includes(city.toLowerCase()))
      continue;
    const re = new RegExp("\\b" + escapeRegex(city) + "\\b", "i");
    if (!re.test(text)) continue;
    const matching = rentals.filter((r) => r.host.city.trim() === city);
    for (const state of new Set(
      matching.map((r) => r.host.state.trim()).filter(Boolean),
    )) {
      const code = stateCode(state);
      const variants = code ? code + "|" + states[code] : escapeRegex(state);
      const full = new RegExp(re.source + ",?\\s+(?:" + variants + ")\\b", "i");
      if (full.test(text)) {
        f.where = city + ", " + state;
        return text.replace(full, " ");
      }
    }
    f.where = city;
    return text.replace(re, " ");
  }
  const match = text.match(
    /\b(?:in|near|around|at|visiting|trip to|delivered to|going to|flying to|traveling to)\s+([^!?.;]+?)(?=\s+(?:and|for|from|with|on|to|please|that|under|during|starting|i|we|need|looking|want|delivered|available)\b|$|[!?.;])/i,
  );
  if (
    match &&
    !/^(?:me|my|the|our|a|an|to|rent|search|find|be|stay)\b/i.test(match[1])
  ) {
    const place = tidy(match[1]).replace(/\b[a-z]/g, (c) => c.toUpperCase());
    const parts = place.split(/,?\s+/);
    const region = [3, 2, 1].find(
      (n) => n < parts.length && stateCode(parts.slice(-n).join(" ")),
    );
    f.where = region
      ? parts.slice(0, -region).join(" ") +
        ", " +
        stateCode(parts.slice(-region).join(" "))
      : place;
    return text.replace(match[0], " ");
  }
  return text;
}

export function understandTrip(
  request: string,
  rentals: Rental[],
  today = new Date(),
): Filters {
  const f = { ...defaultFilters };
  let text = tidy(request.slice(0, 260))
    .replace(/[’]/g, "'")
    .replace(
      /\b(?:zip(?: code)?\s*)?(\d{5})(?:-\d{4})?\b/i,
      (_, zip: string) => {
        f.where = zip;
        return " ";
      },
    );
  text = text
    .replace(/\b(?:[a-z]+[- ])?[a-z]+ (?:dollars?|usd)\b/gi, digits)
    .replace(
      /\b(under|below|less than|no more than|max(?:imum)?|up to|at most|at least|over|above)\s*\$?\s*(\d{1,4}(?:\.\d{1,2})?)(?:\s*(?:dollars?|usd))?(?:\s*(?:a|per|\/)\s*day)?/gi,
      (_, bound: string, amount: string) => {
        f[/^(over|above|at least)$/i.test(bound) ? "min" : "max"] = amount;
        return " ";
      },
    );
  const pickup = /\bpick[ -]?up\b/i.test(text),
    delivery = /\b(deliver(?:ed|y)?|drop[ -]?off)\b/i.test(text);
  if (pickup !== delivery) f.method = pickup ? "pickup" : "delivery";
  text = text
    .replace(
      /\b(?:to|at|for) (?:my|our|the) (?:hotel|resort|airbnb|vacation rental|kids|family)\b/gi,
      " ",
    )
    .replace(/\bdowntown\s+/gi, " ")
    .replace(/\b(?:my|our) family (?:is|will be)\b/gi, " ")
    .replace(/\b(?:flying|heading|driving) to\b/gi, "going to")
    .replace(/\b(deliver(?:ed|y)?|drop[ -]?off)\s+to\b/gi, "in")
    .replace(
      /\b(?:pick[ -]?up|deliver(?:ed|y)?|drop[ -]?off)(?: only)?\b/gi,
      " ",
    );
  text = splitDates(tidy(text), today, f);
  const zip = f.where;
  text = location(text, rentals, f);
  // A precise service ZIP takes precedence over a city in the same request.
  if (zip) f.where = zip;
  text = tidy(
    text.replace(
      /\b(?:with|for|to|at|in|on|around|near|from|between|starting|through|by|this|until)\s*$/i,
      "",
    ),
  )
    .replace(
      /\b(?:something to |to )?keep (?:our |my |the )?(?:drinks|food) (?:cool|cold)\b/gi,
      "cooler",
    )
    .replace(
      /\b(?:somewhere|a place|a bed) for (?:our |a |my )?(?:baby|infant) to sleep\b/gi,
      "crib",
    )
    .replace(/\b(?:pushchairs?|prams?)\b/gi, "stroller")
    .replace(/\bbicycles?\b/gi, "bike")
    .replace(/\b(?:surf|paddle) boards?\b/gi, (s) => s.replace(" ", ""))
    .replace(/\b(?:a couple of|a pair of)\b/gi, "two")
    .replace(
      /\b(?:on|for|during)\s+(?:our|my|a|the)\s+(?:trip|vacation|stay)\b/gi,
      " ",
    );
  text = text.replace(/(\d+)-(person|seater|quart|wheel|speed)\b/gi, "$1 $2");
  const tokens = nlp.readDoc(text).tokens();
  const tags = tokens.out(nlp.its.pos);
  const words = tokens.out();
  const gear: string[] = [];
  // The POS model separates the noun phrase from the surrounding request,
  // including unlisted gear names and modifiers such as folding or insulated.
  for (const [i, word] of words.entries()) {
    const w = word.toLowerCase();
    // A host's crib and stroller usually have separate listings.
    if (
      (w === "and" || w === "or") &&
      gear.some(isGear) &&
      words.slice(i + 1).some(isGear)
    ) {
      gear.push("or");
      continue;
    }
    if (
      !gear.length &&
      !f.quantity &&
      tags[i] === "NUM" &&
      !/^(?:person|people|seater|passenger|quart|qt|liter|litre|wheel|day|days|speed)$/i.test(
        words[i + 1] || "",
      )
    ) {
      const n = counts.indexOf(w) > 0 ? counts.indexOf(w) : Number(w);
      if (n >= 1 && n < 1000 && Number.isInteger(n)) {
        f.quantity = n > 1 ? String(n) : "";
        continue;
      }
    }
    if (
      /^(?:i|i'm|i'd|hi|hey|hello|us|like|need|needs|want|wants|rent|renting|rental|rentals|hire|show|find|looking|available|search|please|gear|items?|equipment|anywhere|nearby|locally|local|trip|vacation|only|day|days|night|nights|going|traveling|visiting|thanks|thank|something|there|price|budget|help|interested|prefer|preferably|during|starting|from|around|near|in|for|between|to|on|with|under)$/i.test(
        w,
      )
    )
      continue;
    if (
      ["NOUN", "PROPN", "ADJ", "NUM"].includes(tags[i]) ||
      isGear(w) ||
      /^(?:small|medium|large|extra|compact)$/i.test(w) ||
      /(?:ing|ed)$/.test(w)
    )
      gear.push(word);
  }
  f.what = gear.join(" ");
  return f;
}
