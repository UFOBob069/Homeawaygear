import { categories, type Rental } from "./directory";
import { slugify } from "./utils";
export type Topic = {
  slug: string;
  title: string;
  icon: string;
  category: string;
  photo: string;
  intro: string;
  examples: string[];
  question: string;
};
const topics: Record<
  string,
  [string, string, string, string, string[], string]
> = {
  baby: [
    "baby-gear",
    "Baby gear",
    "stroller",
    "Compare the items you’ll use every day with what your accommodation already provides.",
    ["Strollers", "Cribs", "High chairs"],
    "Which model will arrive, what are its dimensions and what accessories come with it?",
  ],
  beach: [
    "beach-gear",
    "Beach gear",
    "chairs",
    "Build a beach kit around the walk from your parking spot or rental to the sand.",
    ["Folding chairs", "Umbrellas", "Beach wagons"],
    "What folds down, how much does it weigh and can I return it at a different time?",
  ],
  water: [
    "water-sports",
    "Water sports",
    "boards",
    "Choose a board or boat around the launch point, the space you have for transport and your experience.",
    ["Surfboards", "Kayaks", "Paddleboards"],
    "Is pickup at the water or at a shop, and what equipment is included in the rate?",
  ],
  camp: [
    "camping-gear",
    "Camping gear",
    "tent",
    "Plan for the size of your campsite and the space your bags will take up once everyone is inside.",
    ["Tents", "Sleeping pads", "Camp kitchens"],
    "What’s in the kit, which supplies do I bring and how should I pack it for return?",
  ],
  bike: [
    "bikes",
    "Bike",
    "bike",
    "Match the bike to your route, then compare frame size, gearing and pickup options.",
    ["Beach cruisers", "Road bikes", "Mountain bikes"],
    "Can you confirm frame sizes for the group and whether locks and helmets are included?",
  ],
  ski: [
    "winter-sports",
    "Winter sports",
    "skis",
    "Arrange fitting and pickup before your mountain day. Leave time to exchange boots or adjust the equipment.",
    ["Skis", "Snowboards", "Snowshoes"],
    "Can we pick up the evening before and swap sizes without a second rental charge?",
  ],
  mobility: [
    "mobility-equipment",
    "Mobility equipment",
    "wheelchair",
    "Compare equipment dimensions with your vehicle, hotel entrance, elevator and storage space.",
    ["Wheelchairs", "Mobility scooters", "Walkers"],
    "What are the folded dimensions, the weight of the largest piece and the delivery options?",
  ],
  cooler: [
    "outdoor-gear",
    "Outdoor gear",
    "cooler",
    "Plan a picnic, a day on the road or an afternoon outside without filling your luggage.",
    ["Coolers", "Lawn chairs", "Shade canopies"],
    "How much fits inside and can I collect everything in one trip?",
  ],
  home: [
    "home-essentials",
    "Home essentials",
    "games",
    "Check the vacation rental’s amenities before you bring extra equipment for a longer stay.",
    ["Fans", "Folding tables", "Board games"],
    "Can you deliver after check-in and collect the items before we leave?",
  ],
  camera: [
    "camera-gear",
    "Camera gear",
    "camera",
    "Build a lightweight kit for a trip or a special event. Match the lens mount and storage format to your equipment.",
    ["Camera bodies", "Lenses", "Tripods"],
    "Which batteries, chargers and memory cards come with this kit, and what deposit do you require?",
  ],
  party: [
    "event-equipment",
    "Event equipment",
    "games",
    "Start with your guest count and the venue’s setup window. Check what’s provided before renting extras.",
    ["Party games", "Folding chairs", "Tables"],
    "Does the quote include setup, breakdown and collection after the event?",
  ],
};
export const guides: Topic[] = categories.slice(1).map(([category, icon]) => {
  const [slug, title, photo, intro, examples, question] = topics[icon];
  return { category, icon, slug, title, photo, intro, examples, question };
});
type GuideNote = { topic: string; tip: string; question: string };
type City = { name: string; region: string; intro: string; notes: GuideNote[] };
export const destinations: City[] = [
  {
    name: "Orlando",
    region: "FL",
    intro:
      "A theme park day and a week in a vacation home call for different gear. Start with your lodging address and the times you’ll be there to receive a delivery.",
    notes: [
      {
        topic: "baby",
        tip: "For a park day, compare stroller size and how it folds for the shuttle. For a crib, check what your hotel can provide first. If you’re staying in Kissimmee, give the supplier that exact ZIP code when asking for a delivery quote.",
        question:
          "Can you bring the stroller to our resort after check-in, and do we need to meet you in the lobby?",
      },
      {
        topic: "mobility",
        tip: "If you’re moving between a resort and several parks, ask about overnight storage and the equipment’s folded size. Confirm pickup at the end of your last park day, especially if you change hotels.",
        question:
          "Can I keep the equipment overnight and arrange pickup at a different Orlando hotel?",
      },
    ],
  },
  {
    name: "San Diego",
    region: "CA",
    intro:
      "For a day split between Mission Bay and the ocean, plan how to move bulky gear between stops and where to return it before dinner.",
    notes: [
      {
        topic: "beach",
        tip: "Compare the walk from your Mission Beach rental with the distance from the supplier’s pickup point. A pair of folding chairs may be easier to carry than a full beach setup if you’re walking along the boardwalk.",
        question:
          "Can you meet us near our beach rental, and will the chairs and umbrella fit in a compact car?",
      },
      {
        topic: "water",
        tip: "A kayak for Mission Bay and a surfboard for Pacific Beach have different transport needs. Agree on the exact pickup spot and ask about returning wet equipment before driving it back.",
        question:
          "Is there a pickup point by the bay, and do you provide a cart to reach the water?",
      },
    ],
  },
  {
    name: "Miami Beach",
    region: "FL",
    intro:
      "Hotel entrances and beach access points can be several blocks apart. Choose where you’ll collect and store gear before setting a delivery time.",
    notes: [
      {
        topic: "bike",
        tip: "For a ride along the Miami Beach waterfront, ask about cruiser sizes, locks and the closest return point. Check with your hotel about overnight bike storage before choosing a multiday rate.",
        question:
          "Can we pick up two different frame sizes near South Beach and return them the same evening?",
      },
    ],
  },
  {
    name: "Honolulu",
    region: "HI",
    intro:
      "Packing light for Oʻahu starts with the activities on your itinerary. Compare a short pickup near Waikīkī with a longer rental that you can take along the coast.",
    notes: [
      {
        topic: "water",
        tip: "If you’re staying in Waikīkī without a car, ask how far you’ll need to carry the board. Compare a few hours with a full day and confirm storage before keeping it overnight.",
        question:
          "Where can I collect a board on foot from Waikīkī, and when is the last return?",
      },
    ],
  },
  {
    name: "Denver",
    region: "CO",
    intro:
      "If Denver is the first stop on a mountain road trip, leave room between your flight, vehicle pickup and the drive to camp.",
    notes: [
      {
        topic: "camp",
        tip: "Before heading out of Denver, compare your campsite dimensions with the tent footprint and check the kit against your packing list. Work backward from your return flight to choose a gear drop-off time.",
        question:
          "Could I collect a tent and sleeping pads after my flight and return them before heading back to the airport?",
      },
    ],
  },
  {
    name: "South Lake Tahoe",
    region: "CA",
    intro:
      "Plan a fitting near your lodging and check whether your return window works with the drive home.",
    notes: [
      {
        topic: "ski",
        tip: "For a group staying near Heavenly, collect everyone’s sizes before requesting a quote. Check whether an evening fitting counts as a rental day and where to exchange boots the next morning.",
        question:
          "Can the whole group try on equipment the evening before and return it after our final ski day?",
      },
    ],
  },
];
const states =
  "AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming".split(
    "|",
  );
const regions = new Map(
  states.map((s) => [s.slice(3).toLowerCase(), s.slice(0, 2)]),
);
function regionName(s: string) {
  return regions.get(s.trim().toLowerCase()) || s.trim().toUpperCase();
}
export function cityKey(name: string, state: string) {
  const clean = (s: string) =>
    slugify(s.normalize("NFKD").replace(/\p{M}/gu, ""));
  const city = clean(name),
    region = clean(regionName(state));
  return city && region ? city + "-" + region : "";
}
export type Destination = City & { key: string; available: Set<string> };
export function directoryIndex(items: Rental[]) {
  const places = new Map<string, Destination>();
  function add(city: City) {
    const key = cityKey(city.name, city.region);
    if (!key) return;
    if (!places.has(key))
      places.set(key, {
        ...city,
        key,
        available: new Set(city.notes.map((n) => n.topic)),
      });
    return places.get(key);
  }
  destinations.forEach(add);
  const listings = items.filter((r) => !r.host.sample && !r.soldOut);
  for (const row of listings) {
    const place = add({
      name: row.host.city,
      region: regionName(row.host.state),
      intro: "",
      notes: [],
    });
    const topic = guides.find((g) => g.category === row.category);
    if (place && topic) place.available.add(topic.icon);
  }
  return {
    listings,
    places: [...places.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}
export const guideUrl = (place?: Destination, topic?: Topic) =>
  "/rentals" +
  (place ? "/" + place.key : topic ? "/gear" : "") +
  (topic ? "/" + topic.slug : "");
export const cityTopics = (place: Destination) =>
  guides.filter((g) => place.available.has(g.icon));
export function sitemapPaths(items: Rental[]) {
  const paths = new Set([
    "/",
    "/hosts",
    "/earnings",
    "/about",
    "/support",
    "/privacy",
    "/terms",
    "/supplier-agreement",
    "/rentals",
  ]);
  for (const g of guides) paths.add(guideUrl(undefined, g));
  for (const p of directoryIndex(items).places) {
    paths.add(guideUrl(p));
    for (const g of cityTopics(p)) paths.add(guideUrl(p, g));
  }
  for (const { host } of items)
    if (!host.sample) paths.add("/p/" + encodeURIComponent(host.slug));
  return [...paths];
}
export function selectGuide(items: Rental[], path: string[]) {
  const { places, listings } = directoryIndex(items);
  const [key, segment] = path;
  const place = places.find((p) => p.key === key),
    topic = guides.find((g) => g.slug === segment);
  if (
    path.length > 2 ||
    (path.length > 0 && !place && !(key === "gear" && topic)) ||
    (path.length === 2 &&
      (!topic || (place && !place.available.has(topic.icon))))
  )
    return;
  const rows = listings.filter(
    (r) =>
      (!place || cityKey(r.host.city, r.host.state) === place.key) &&
      (!topic || topic.category === r.category),
  );
  const note = place?.notes.find((n) => n.topic === topic?.icon);
  const location = place ? place.name + ", " + place.region : "";
  const title =
    (topic ? topic.title + " rentals" : "Gear rentals") +
    (location
      ? " in " + location
      : topic
        ? " for your trip"
        : " by destination");
  const intro =
    note?.tip ||
    place?.intro ||
    topic?.intro ||
    (location
      ? "Compare rental gear from independent suppliers in " +
        location +
        ". Confirm your dates, total price and handoff with each supplier."
      : "Choose a destination or a type of gear. See local listings, plan your pickup and find out what to ask before you rent.");
  return { places, place, topic, note, rows, location, title, intro };
}
