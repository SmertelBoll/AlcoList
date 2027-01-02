import { z } from "zod";
import { CONTEST_KINDS } from "../models/social.js";
import { localDate } from "./common.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const objectId = z.string().regex(/^[0-9a-f]{24}$/);

// A real date (not 2026-02-31).
const realDate = localDate.refine((value) => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value));
// The day it is where the person is: at most one away from the server's.
const today = realDate.refine((value) => Math.abs(Date.parse(value) - Date.now()) < 2 * DAY_MS);

// "@" in front is how handles are written, not a part of them.
export const handle = z.string().trim().toLowerCase().transform((value) => value.replace(/^@/, "")).pipe(z.string().regex(/^[a-z0-9_]{5,20}$/));

export const handleSchema = z.object({ handle });
export const personSchema = z.object({ userId: objectId });
export const togetherSchema = z.object({ userId: objectId, date: realDate.refine((value) => Date.parse(value) < Date.now() + DAY_MS) });
export const acceptContestSchema = z.object({ today });

export const contestSchema = z
  .object({
    kind: z.enum(CONTEST_KINDS),
    friends: z.array(objectId).min(1).max(9).transform((ids) => [...new Set(ids)]),
    until: realDate.nullable().default(null),
    days: z.number().int().min(1).max(365).nullable().default(null),
    stake: z.string().trim().max(100).default(""),
    today,
  })
  .refine(({ until, days }) => !(until && days))
  // Only "who lasts longer" may go on until one is left.
  .refine(({ kind, until, days }) => until || days || kind === "sober" || kind === "drinking")
  .refine(({ until, today }) => !until || (until >= today && Date.parse(until) < Date.now() + 366 * DAY_MS));
