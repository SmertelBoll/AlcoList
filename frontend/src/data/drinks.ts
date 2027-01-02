import { useMemo } from "react";
import { BUILTIN_DRINKS, MIX, type BuiltinDrink } from "@/constants/drinks";
import type { DrinkLook } from "@/components/DrinkIcon";
import { useI18n } from "@/i18n/I18nProvider";
import { compareIso, parseLocalDate, todayLocal } from "@/utils/dates";
import { useCollection } from "./hooks";
import { getSnapshot, saveEntity } from "./store";
import type { Drink, Entry, Level } from "./types";

export const DRINK_NAME_MAX = 30;

export type DrinkInfo = { id: string; name: string; look: DrinkLook; builtin: BuiltinDrink | null; own: Drink | null };

const MIX_LOOK: DrinkLook = { kind: "mix" };

const builtinLook = (drink: BuiltinDrink): DrinkLook =>
  drink.key === MIX ? MIX_LOOK : { kind: "glass", glass: drink.glass, color: drink.color, garnish: drink.garnish };

// Made once, so a memoized icon sees the same object on every render.
const BUILTIN_LOOKS = new Map(BUILTIN_DRINKS.map((drink) => [drink.key, builtinLook(drink)]));

export const lookOf = (drink: Pick<Drink, "iconKind" | "icon" | "color" | "photoId">): DrinkLook => {
  if (drink.iconKind === "photo" && drink.photoId) return { kind: "photo", photoId: drink.photoId };
  if (drink.iconKind === "emoji") return { kind: "emoji", emoji: drink.icon };
  return { kind: "glass", glass: drink.icon, color: drink.color ?? "#FFC53D" };
};

// Every drink by id: built-in and own ones, removed ones too (older entries still show them).
export const useDrinks = () => {
  const { t } = useI18n();
  const own = useCollection("drinks");
  return useMemo(() => {
    const all = new Map<string, DrinkInfo>();
    for (const drink of BUILTIN_DRINKS) {
      all.set(drink.key, { id: drink.key, name: t(`drink.${drink.key}`), look: BUILTIN_LOOKS.get(drink.key)!, builtin: drink, own: null });
    }
    for (const drink of own) all.set(drink.id, { id: drink.id, name: drink.name, look: lookOf(drink), builtin: null, own: drink });
    // An entry whose drink hasn't arrived from the server yet.
    const unknown: DrinkInfo = { id: "", name: t("drink.unknown"), look: MIX_LOOK, builtin: null, own: null };
    return { all, get: (id: string) => all.get(id) ?? unknown };
  }, [own, t]);
};

// The same for a friend's calendar: their own drinks are found among theirs.
export const drinkFinder = (drinks: { get: (id: string) => DrinkInfo }, own: Drink[]) => {
  const theirs = new Map<string, DrinkInfo>(own.map((drink) => [drink.id, { id: drink.id, name: drink.name, look: lookOf(drink), builtin: null, own: drink }]));
  return (id: string) => theirs.get(id) ?? drinks.get(id);
};

// The order drinks are offered in, as tags are in MyBudget: a "frecency" score. Every entry adds a weight that halves
// every HALF_LIFE_DAYS, so a few drinks of the last two weeks outweigh many from months ago. Drinks never entered
// keep the built-in order, own ones first.
const HALF_LIFE_DAYS = 14;
const DAY_MS = 86_400_000;

export const useRankedDrinks = () => {
  const { all } = useDrinks();
  const entries = useCollection("entries");
  return useMemo(() => {
    const today = parseLocalDate(todayLocal()).getTime();
    const scores = new Map<string, number>();
    for (const entry of entries) {
      const age = Math.max(0, (today - parseLocalDate(entry.date).getTime()) / DAY_MS);
      scores.set(entry.drinkId, (scores.get(entry.drinkId) ?? 0) + Math.pow(0.5, age / HALF_LIFE_DAYS));
    }
    // The sort is stable: equal scores stay in the order of the list.
    const offered = [...all.values()].filter((drink) => !drink.own?.hidden);
    const listed = [...offered.filter((drink) => drink.own), ...offered.filter((drink) => !drink.own)];
    return listed.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
  }, [all, entries]);
};

const newestFirst = (a: Entry, b: Entry) => compareIso(b.date, a.date) || compareIso(b.clientCreatedAt, a.clientCreatedAt);

const DEFAULT_LEVEL: Level = 2;

// What a new entry of this drink starts with: a medium glass, and the volume and strength of the last time (usual ones the
// first time).
export const startingValues = (drinkId: string): { level: Level; volume: number | null; abv: number | null } => {
  const last = getSnapshot("entries").filter((entry) => entry.drinkId === drinkId).sort(newestFirst)[0];
  if (last) return { level: DEFAULT_LEVEL, volume: last.volume, abv: last.abv };
  const builtin = BUILTIN_DRINKS.find((drink) => drink.key === drinkId);
  return { level: DEFAULT_LEVEL, volume: builtin?.volume ?? null, abv: builtin?.abv ?? null };
};

// Entries by day, in the order they were added.
export const daysOf = (entries: Entry[]) => {
  const days = new Map<string, Entry[]>();
  for (const entry of entries) {
    const list = days.get(entry.date);
    if (list) list.push(entry);
    else days.set(entry.date, [entry]);
  }
  days.forEach((list) => list.sort((a, b) => compareIso(a.clientCreatedAt, b.clientCreatedAt)));
  return days;
};

export const useDays = () => {
  const entries = useCollection("entries");
  return useMemo(() => daysOf(entries), [entries]);
};

// The calendar's icon for a day: the drink itself at its fullest, or the three glasses for different drinks.
export const daySummary = (entries: Entry[]): { drinkId: string; level: Level } => {
  const [first, ...rest] = entries;
  if (rest.some((entry) => entry.drinkId !== first.drinkId)) return { drinkId: MIX, level: 3 };
  return { drinkId: first.drinkId, level: Math.max(...entries.map((entry) => entry.level)) as Level };
};

export const saveDrink = (drink: Drink) => saveEntity("drinks", drink);

// A removed drink is only hidden, so the calendar and statistics keep its name and icon. Always, even when no entry here
// uses it: another phone may have one that hasn't arrived yet.
export const removeDrink = (drink: Drink) => saveEntity("drinks", { ...drink, hidden: true });

// One record per day and user: the id is made of both, so two phones write the same one. An emptied one is saved as
// empty, not deleted: the server doesn't let a deleted id come back.
export const saveDayNote = (userId: string, date: string, patch: { text?: string; sober?: boolean }) => {
  const saved = getSnapshot("dayNotes").find((note) => note.date === date);
  return saveEntity("dayNotes", { id: `note-${userId}-${date}`, date, text: patch.text ?? saved?.text ?? "", sober: patch.sober ?? saved?.sober ?? false });
};

export const useDayNote = (date: string) => {
  const notes = useCollection("dayNotes");
  return useMemo(() => notes.find((note) => note.date === date)?.text ?? "", [notes, date]);
};

// Days marked with "Didn't drink".
export const useSoberDays = (): Set<string> => {
  const notes = useCollection("dayNotes");
  return useMemo(() => new Set(notes.filter((note) => note.sober).map((note) => note.date)), [notes]);
};
