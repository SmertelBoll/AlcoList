import { BUILTIN_DRINKS, MIX } from "@/constants/drinks";
import { addDays, todayLocal } from "@/utils/dates";
import { newId } from "@/utils/id";
import { soberUntil } from "./stats";
import { getSnapshot } from "./store";
import { isDate, type ImportPlan } from "./transfer";
import type { Entry, Level } from "./types";

// The CSV file another diary, Alcogram, exports: a row per drink, and one with only a date for a day without any. Like our
// own import, it only adds.

const LEVELS: Record<string, Level> = { FEW: 1, HALF: 2, FULL: 3 };
const ML_IN: Record<string, number> = { ml: 1, cl: 10, dl: 100, l: 1000, oz: 29.5735 };
// Named differently there; the rest match once "DARK_BEER" is written as "darkBeer".
const RENAMED: Record<string, string> = { ALL: MIX, LIQUOR: "liqueur", WHISKY: "whiskey" };
const BUILTIN = new Map(BUILTIN_DRINKS.map((drink) => [drink.key, drink]));

const VOLUME_MAX = 20000;
const NOTE_MAX = 500;
const DAY_NOTE_MAX = 1000;

const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    cell = "";
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") endRow();
    else if (char !== "\r") cell += char;
  }
  endRow();
  return rows;
};

const signOf = (code: string) => {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((part) => part.type === "currency")?.value;
  } catch {
    return undefined;
  }
};

// The file has only a currency's sign, which several may share: the main currency goes first, then the best known.
const currencyReader = (main: string, codes: string[]) => {
  const ordered = [main, "USD", "EUR", "GBP", "UAH", "CNY", ...codes];
  const found = new Map<string, string | null>();
  return (sign: string) => {
    if (!found.has(sign)) found.set(sign, ordered.find((code) => code === sign || signOf(code) === sign) ?? null);
    return found.get(sign) ?? null;
  };
};

const drinkFor = (name: string) => {
  const key = RENAMED[name] ?? name.toLowerCase().replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());
  // Champagne, for one: there's no such drink here.
  return BUILTIN.get(key) ?? BUILTIN.get(MIX)!;
};

// Imported entries are given noon and the row's number within its day; one added by hand has seconds.
const stamp = (date: string, index: number) => new Date(Date.parse(`${date}T12:00:00.000Z`) + index * 60_000).toISOString();
const isStamped = (entry: Entry) => entry.clientCreatedAt.startsWith(`${entry.date}T12:`) && entry.clientCreatedAt.endsWith(":00.000Z");
// Without the drink: it is the first thing to be corrected afterwards.
const contentOf = (entry: Entry) => [entry.volume, entry.price, entry.currency, entry.note].join("|");

// null: not a file from Alcogram. skipped: rows that couldn't be read.
export const planAlcogram = (text: string, mainCurrency: string, currencies: string[]): (ImportPlan & { skipped: number }) | null => {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""));
  const at = (name: string) => header?.indexOf(name) ?? -1;
  if (["Date", "Alcohol", "Fullness", "Amount"].some((name) => at(name) < 0)) return null;
  const columns = { date: at("Date"), drink: at("Alcohol"), level: at("Fullness"), amount: at("Amount"), unit: at("Unit"), abv: at("ABV"), price: at("Price"), currency: at("Currency"), note: at("Description") };
  const currencyOf = currencyReader(mainCurrency, currencies);

  let skipped = 0;
  const byDay = new Map<string, Entry[]>();
  const emptyDays = new Map<string, string>();
  for (const row of rows) {
    const read = (column: keyof typeof columns) => row[columns[column]]?.trim() ?? "";
    const date = read("date");
    if (!isDate(date)) {
      skipped += 1;
      continue;
    }
    if (!read("drink")) {
      emptyDays.set(date, read("note").slice(0, DAY_NOTE_MAX));
      continue;
    }
    const drink = drinkFor(read("drink"));
    const amount = Number(read("amount")) * (ML_IN[read("unit").toLowerCase() || "ml"] ?? NaN);
    // Left at 0 there: the drink's usual volume. A few "ml" are litres typed without changing the unit.
    const volume = Math.round(amount === 0 ? drink.volume : amount < 5 ? amount * 1000 : amount);
    const price = Math.round(Number(read("price")) * 100);
    const currency = price ? currencyOf(read("currency")) : (currencyOf(read("currency")) ?? mainCurrency);
    if (!(volume >= 1 && volume <= VOLUME_MAX) || !(price >= 0 && price <= 1e12) || !currency) {
      skipped += 1;
      continue;
    }
    const abv = Number(read("abv"));
    const day = byDay.get(date) ?? [];
    byDay.set(date, day);
    day.push({
      id: newId(),
      drinkId: drink.key,
      level: LEVELS[read("level")] ?? 2,
      volume,
      // 0 is what stands there until it's filled in.
      abv: abv > 0 && abv <= 100 ? abv : null,
      price,
      currency,
      date,
      note: read("note").slice(0, NOTE_MAX),
      clientCreatedAt: stamp(date, day.length),
    });
  }

  // A file imported before: a day gets only as many entries as it lacks, and first of all the ones not here as they are.
  // So what was corrected after the import doesn't come back beside its correction.
  const own = getSnapshot("entries");
  const imported = new Map<string, string[]>();
  for (const entry of own) if (isStamped(entry)) imported.set(entry.date, [...(imported.get(entry.date) ?? []), contentOf(entry)]);
  const entries = [...byDay].flatMap(([date, day]) => {
    const here = imported.get(date) ?? [];
    const lacking = Math.max(0, day.length - here.length);
    const unmatched = [...here];
    const fresh = day.filter((entry) => {
      const match = unmatched.indexOf(contentOf(entry));
      if (match >= 0) unmatched.splice(match, 1);
      return match < 0;
    });
    return fresh.slice(fresh.length - lacking);
  });

  // Earlier days without entries count as days without alcohol by themselves; the latest ones need the mark.
  const today = todayLocal();
  const unknownFrom = addDays(soberUntil(today), 1);
  const drank = new Set([...own.map((entry) => entry.date), ...byDay.keys()]);
  const notes = new Map(getSnapshot("dayNotes").map((note) => [note.date, note]));
  const dayNotes: ImportPlan["dayNotes"] = [...emptyDays].flatMap(([date, note]) => {
    const text = notes.get(date)?.text ? "" : note;
    const sober = date >= unknownFrom && date <= today && !drank.has(date) && !notes.get(date)?.sober;
    return text || sober ? [{ date, text, ...(sober && { sober: true as const }) }] : [];
  });
  return { drinks: [], entries, dayNotes, skipped };
};
