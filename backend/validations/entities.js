import { z } from "zod";
import { color, currency, id, isoDateTime, localDate } from "./common.js";

// Full record as the client sends it on every upsert. Unknown keys are stripped, so a client can never set
// userId, seq or deletedAt.
export const entitySchemas = {
  drinks: z
    .object({
      name: z.string().trim().min(1).max(30),
      iconKind: z.enum(["glass", "emoji", "photo"]),
      icon: z.string().trim().max(32).default(""),
      color: color.nullable().default(null),
      photoId: id.nullable().default(null),
      hidden: z.boolean().default(false),
    })
    .refine((drink) => (drink.iconKind === "photo" ? drink.photoId !== null : drink.icon !== ""), { message: "icon is required" }),
  entries: z.object({
    drinkId: id,
    level: z.number().int().min(1).max(3),
    volume: z.number().int().positive().max(20000),
    abv: z.number().min(0).max(100).nullable().default(null),
    price: z.number().int().min(0).max(1e12).default(0),
    currency,
    date: localDate,
    note: z.string().max(500).default(""),
    clientCreatedAt: isoDateTime,
  }),
  dayNotes: z.object({
    date: localDate,
    text: z.string().max(1000).default(""),
    // Left as it is when missing: an app opened before this field existed doesn't send it.
    sober: z.boolean().optional(),
  }),
};

export const SYNCED_COLLECTIONS = Object.keys(entitySchemas);

export const pushSchema = z.object({
  // The client's dataEpoch; a mismatch means "delete all data" happened elsewhere and these changes are stale.
  epoch: z.number().int().min(0),
  changes: z
    .array(
      z.object({
        collection: z.enum(SYNCED_COLLECTIONS),
        id,
        op: z.enum(["upsert", "delete"]),
        data: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .min(1)
    .max(500),
});

export const pullSchema = z.object({
  since: z.coerce.number().int().min(0).default(0),
  epoch: z.coerce.number().int().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
});
