import type { Category } from "@/types";
export type Specs = Record<string, string>;
type Fields = Record<string, string[]>;
const sizes = ["Small", "Medium", "Large", "Extra large"];
const common = ["Solo", "Two people", "Family", "Group"];
const age = ["Baby", "Toddler", "Child", "Teen", "Adult"];
const profiles: Record<Category, Fields> = {
  "Baby & kids": {
    Type: [
      "Stroller",
      "Crib",
      "Car seat",
      "Booster seat",
      "High chair",
      "Play yard",
      "Toys",
      "Baby carrier",
      "Monitor",
      "Baby gate",
      "Other",
    ],
    "Age group": age.slice(0, 3),
    Format: [
      "Full-size",
      "Compact",
      "Travel",
      "Double",
      "Convertible",
      "Folding",
    ],
  },
  Beach: {
    Type: [
      "Beach chair",
      "Umbrella",
      "Canopy",
      "Beach wagon",
      "Beach toys",
      "Beach blanket",
      "Cooler",
      "Other",
    ],
    Capacity: common,
    Features: ["Folding", "Reclining", "Wheeled", "With shade"],
  },
  "Water sports": {
    Type: [
      "Surfboard",
      "Kayak",
      "Paddleboard",
      "Bodyboard",
      "Snorkel set",
      "Canoe",
      "Wetsuit",
      "Other",
    ],
    Style: [
      "Longboard",
      "Shortboard",
      "Sit-on-top",
      "Sit-inside",
      "Inflatable",
      "Rigid",
    ],
    Capacity: common,
    Level: ["Beginner", "Intermediate", "Advanced"],
  },
  Camping: {
    Type: [
      "Tent",
      "Sleeping bag",
      "Backpack",
      "Camp chair",
      "Camp stove",
      "Lantern",
      "Sleeping pad",
      "Cooler",
      "Other",
    ],
    Capacity: [
      "1 person",
      "2 people",
      "3 people",
      "4 people",
      "5–6 people",
      "7+ people",
    ],
    Season: ["Summer", "Three-season", "Four-season", "Winter"],
  },
  Bikes: {
    Type: [
      "Road bike",
      "Mountain bike",
      "Beach cruiser",
      "Hybrid bike",
      "E-bike",
      "Kids’ bike",
      "Gravel bike",
      "Tandem",
      "Cargo bike",
      "Other",
    ],
    "Frame size": ["Kids", "XS", "S", "M", "L", "XL", "XXL", "Adjustable"],
    Gears: [
      "Single speed",
      "3 speed",
      "7 speed",
      "10 speed",
      "18 speed",
      "21 speed",
      "Other",
    ],
    Rider: age.slice(1),
  },
  "Winter sports": {
    Type: [
      "Alpine skis",
      "Cross-country skis",
      "Snowboard",
      "Snowshoes",
      "Sled",
      "Ski boots",
      "Poles",
      "Other",
    ],
    Rider: age.slice(2),
    Level: ["Beginner", "Intermediate", "Advanced"],
    "Length (cm)": [],
  },
  Mobility: {
    Type: [
      "Wheelchair",
      "Mobility scooter",
      "Walker",
      "Rollator",
      "Crutches",
      "Other",
    ],
    Style: ["Manual", "Powered", "Transport"],
    Portability: ["Folding", "Disassembles", "Fixed frame"],
    "Seat width (in)": [],
  },
  Outdoors: {
    Type: [
      "Cooler",
      "Hiking poles",
      "Hammock",
      "Fishing gear",
      "Binoculars",
      "Picnic set",
      "Outdoor chair",
      "Other",
    ],
    Size: sizes,
  },
  Home: {
    Type: [
      "Air mattress",
      "Fan",
      "Desk",
      "Office chair",
      "Bedding",
      "Kitchen gear",
      "Coffee maker",
      "Other",
    ],
    Size: ["Twin", "Full", "Queen", "King", ...sizes],
    Power: ["Plug-in", "Battery", "Manual"],
  },
  Photography: {
    Type: [
      "Mirrorless camera",
      "DSLR",
      "Action camera",
      "Lens",
      "Tripod",
      "Camcorder",
      "Lighting",
      "Other",
    ],
    "Lens mount": [],
    "Focal length": [],
    Kit: ["Body only", "With lens", "Complete kit"],
  },
  Events: {
    Type: [
      "Lawn game",
      "Folding table",
      "Folding chair",
      "Canopy",
      "Speaker",
      "Projector",
      "Decor",
      "Party lighting",
      "Other",
    ],
    "Group size": ["1–4", "5–10", "11–20", "21–50", "51+"],
    Setting: ["Indoor", "Outdoor", "Indoor or outdoor"],
  },
};
export function fieldsFor(category: string, type?: string): Fields {
  if (!Object.hasOwn(profiles, category)) return {};
  const fields = profiles[category as Category];
  return {
    ...(type === "Cooler" && fields.Type.includes(type)
      ? {
          Type: fields.Type,
          Size: sizes,
          Style: [
            "Hard-sided",
            "Soft-sided",
            "Backpack",
            "Wheeled",
            "Electric",
          ],
          "Capacity (qt)": [],
        }
      : fields),
    Brand: [],
  };
}
export function validSpecs(category: string, specs: Specs) {
  const fields = fieldsFor(category, specs.Type);
  return Object.entries(specs).every(
    ([key, val]) =>
      Object.hasOwn(fields, key) &&
      (!fields[key].length || fields[key].includes(val)) &&
      (!/\((qt|cm|in)\)$/.test(key) ||
        (/^\d{1,4}(\.\d{1,2})?$/.test(val) && Number(val) > 0)),
  );
}
export function searchableSpecs(specs: Specs = {}) {
  const aliases: Record<string, string> = {
    "Beach cruiser": "beach bike cruiser bike",
    "Road bike": "speed bike racing bicycle",
    "Mountain bike": "mtb mountain bicycle",
    "E-bike": "ebike electric bicycle",
    "Kids’ bike": "kids bike children bicycle",
  };
  return [
    Object.values(specs).join(" "),
    aliases[specs.Type] || "",
    specs["Capacity (qt)"]
      ? specs["Capacity (qt)"] + "qt " + specs["Capacity (qt)"] + " quart"
      : "",
  ].join(" ");
}
export const sampleSpecs: Record<string, Specs> = {
  chairs: { Type: "Beach chair", Features: "Folding" },
  stroller: { Type: "Stroller", Format: "Full-size" },
  crib: { Type: "Crib", Format: "Full-size" },
  boards: { Type: "Surfboard", Style: "Longboard" },
  tent: { Type: "Tent", Capacity: "4 people" },
  bike: {
    Type: "Beach cruiser",
    "Frame size": "M",
    Gears: "Single speed",
    Rider: "Adult",
  },
  kayak: { Type: "Kayak", Style: "Sit-on-top", Capacity: "Solo" },
  cooler: {
    Type: "Cooler",
    Size: "Medium",
    Style: "Hard-sided",
    "Capacity (qt)": "45",
    Brand: "YETI",
  },
  skis: { Type: "Alpine skis" },
  wheelchair: { Type: "Wheelchair", Style: "Manual", Portability: "Folding" },
  games: { Type: "Lawn game", Setting: "Outdoor" },
  camera: { Type: "Mirrorless camera", Kit: "With lens" },
};
