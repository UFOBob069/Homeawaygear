import { z } from "zod";
import { imageUrl } from "./api";
import { CATEGORIES } from "@/types";
import { validSpecs } from "./specs";
const date = z.union([z.literal(""), z.iso.date()]);
export const itemSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    category: z.enum(CATEGORIES),
    description: z.string().trim().max(2000),
    photos: z.array(imageUrl).max(10),
    quantity: z.number().int().min(1).max(100000),
    dailyPrice: z.number().min(0).max(100000).nullable(),
    specs: z
      .record(
        z.string().max(32),
        z
          .string()
          .trim()
          .min(1)
          .max(48)
          .regex(/^[^@<>]+$/),
      )
      .default({}),
    bundleTags: z.array(z.string().max(90)).max(30),
    soldOut: z.boolean().default(false),
    season: z
      .array(z.number().int().min(1).max(12))
      .max(12)
      .refine((v) => new Set(v).size === v.length)
      .default([]),
    blockedFrom: date,
    blockedTo: date,
  })
  .refine(
    (i) => validSpecs(i.category, i.specs),
    "Choose details for this category.",
  )
  .refine(
    (i) =>
      (!i.blockedFrom && !i.blockedTo) ||
      (i.blockedFrom && i.blockedFrom <= i.blockedTo),
    "Choose a valid unavailable date range.",
  );
