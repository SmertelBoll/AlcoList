import { addDays, parseLocalDate, toLocalDate } from "@/utils/dates";
import type { PeriodRange } from "@/utils/periods";
import { convert, type Rates } from "./rates";
import type { Entry } from "./types";

// A day with nothing entered counts as a day without alcohol from the day before yesterday back. Yesterday and today
// may simply not be filled in yet: without an entry they count as neither, unless marked with "Didn't drink".
export const soberUntil = (today: string) => addDays(today, -2);

export type DrinkTotal = { drinkId: string; count: number; volume: number; spent: number };

export type PeriodStats = {
  drankDays: number;
  // Days it's known about: with alcohol or without.
  knownDays: number;
  soberDays: number;
  // Percent of the known days, 0-100.
  share: number;
  // Millilitres.
  volume: number;
  pureAlcohol: number;
  // Minor units of the main currency.
  spent: number;
  longestSober: number;
  drinks: DrinkTotal[];
  // Days with alcohol and known days by weekday, 0 = Sunday.
  weekdays: { drank: number; known: number }[];
};

export const periodStats = (entries: Entry[], range: Pick<PeriodRange, "start" | "end">, today: string, currency: string, rates: Rates, marked: Set<string>): PeriodStats => {
  const inside = entries.filter((entry) => entry.date >= range.start && entry.date <= range.end);
  const drank = new Set(inside.map((entry) => entry.date));
  const sober = soberUntil(today);
  const weekdays = Array.from({ length: 7 }, () => ({ drank: 0, known: 0 }));

  let knownDays = 0;
  let longestSober = 0;
  let run = 0;
  const end = range.end < today ? range.end : today;
  const cursor = parseLocalDate(range.start);
  for (let date = range.start; date <= end; ) {
    const had = drank.has(date);
    if (had || date <= sober || marked.has(date)) {
      const weekday = weekdays[cursor.getDay()];
      knownDays += 1;
      weekday.known += 1;
      if (had) weekday.drank += 1;
      run = had ? 0 : run + 1;
      longestSober = Math.max(longestSober, run);
    }
    cursor.setDate(cursor.getDate() + 1);
    date = toLocalDate(cursor);
  }

  const totals = new Map<string, DrinkTotal>();
  let volume = 0;
  let pureAlcohol = 0;
  let spent = 0;
  for (const entry of inside) {
    // Bought in another currency: at today's rate, as only the amount paid is stored.
    const cost = convert(entry.price, entry.currency, currency, rates) ?? 0;
    volume += entry.volume;
    pureAlcohol += (entry.volume * (entry.abv ?? 0)) / 100;
    spent += cost;
    const total = totals.get(entry.drinkId) ?? { drinkId: entry.drinkId, count: 0, volume: 0, spent: 0 };
    total.count += 1;
    total.volume += entry.volume;
    total.spent += cost;
    totals.set(entry.drinkId, total);
  }

  return {
    drankDays: drank.size,
    knownDays,
    soberDays: knownDays - drank.size,
    share: knownDays ? Math.round((drank.size / knownDays) * 100) : 0,
    volume,
    pureAlcohol,
    spent,
    longestSober,
    drinks: [...totals.values()].sort((a, b) => b.volume - a.volume),
    weekdays,
  };
};

const MAX_DAY_BARS = 62;

export type Bucket = { key: string; start: string; end: string; volume: number };

// The bars of the chart: days of a week, a month or up to two months; otherwise months, and years for more than two.
export const volumeBuckets = (entries: Entry[], range: PeriodRange): Bucket[] => {
  const size = addDays(range.start, MAX_DAY_BARS) > range.end ? 10 : spanInYears(range) <= 2 ? 7 : 4;
  const buckets: Bucket[] = [];
  const byKey = new Map<string, Bucket>();
  const cursor = parseLocalDate(range.start);
  if (size < 10) cursor.setDate(1);
  if (size === 4) cursor.setMonth(0);
  while (toLocalDate(cursor) <= range.end) {
    const start = toLocalDate(cursor);
    if (size === 10) cursor.setDate(cursor.getDate() + 1);
    else if (size === 7) cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setFullYear(cursor.getFullYear() + 1);
    const bucket = { key: start.slice(0, size), start, end: addDays(toLocalDate(cursor), -1), volume: 0 };
    buckets.push(bucket);
    byKey.set(bucket.key, bucket);
  }
  for (const entry of entries) {
    if (entry.date < range.start || entry.date > range.end) continue;
    const bucket = byKey.get(entry.date.slice(0, size));
    if (bucket) bucket.volume += entry.volume;
  }
  return buckets;
};

const spanInYears = (range: PeriodRange) => Number(range.end.slice(0, 4)) - Number(range.start.slice(0, 4)) + 1;

// Full days since the last drink; null when nothing has been entered.
export const daysSinceLast = (entries: Entry[], today: string) => {
  let last = "";
  for (const entry of entries) if (entry.date > last) last = entry.date;
  if (!last) return null;
  return Math.max(0, Math.round((parseLocalDate(today).getTime() - parseLocalDate(last).getTime()) / 86_400_000));
};
