import type { Collection } from "./types";

// A record as it is stored: everything but its id, as JSON.
export type StoredRecord = { collection: Collection; id: string; data: string };
// data null: the record is deleted.
export type Change = { collection: Collection; id: string; data: string | null };
export type OutboxRow = { seq: number; collection: Collection; id: string; op: "upsert" | "delete"; data: string | null };
