// Records as the app keeps them; the same fields as the backend schemas (backend/validations/entities.js).
// Amounts are integers in minor units (cents); dates are local "YYYY-MM-DD"; times are ISO strings.

type Base = {
  id: string;
  // Set by the server; absent on a record made offline that hasn't synced yet.
  createdAt?: string;
  updatedAt?: string;
};

// How full the glass on the icon is: a little, about two thirds, full.
export type Level = 1 | 2 | 3;
export const LEVELS: Level[] = [1, 2, 3];

export type IconKind = "glass" | "emoji" | "photo";

// A drink the user added; the built-in ones are in constants/drinks.ts.
export type Drink = Base & {
  name: string;
  iconKind: IconKind;
  // A glass from constants/glasses.ts, or the emoji itself.
  icon: string;
  // The liquid in a glass.
  color: string | null;
  photoId: string | null;
  // Removed, but older entries still show it.
  hidden: boolean;
};

export type Entry = Base & {
  // A built-in drink's key or the id of a Drink.
  drinkId: string;
  level: Level;
  volume: number;
  abv: number | null;
  price: number;
  currency: string;
  date: string;
  note: string;
  clientCreatedAt: string;
};

// A day's note, and whether it was marked as a day without alcohol.
export type DayNote = Base & { date: string; text: string; sober?: boolean };

export type EntityMap = {
  drinks: Drink;
  entries: Entry;
  dayNotes: DayNote;
};

export type Collection = keyof EntityMap;

export const COLLECTIONS: Collection[] = ["drinks", "entries", "dayNotes"];
