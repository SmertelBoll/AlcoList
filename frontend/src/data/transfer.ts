import { BUILTIN_DRINKS } from "@/constants/drinks";
import { GLASSES } from "@/constants/glasses";
import { compareIso, parseLocalDate, toLocalDate } from "@/utils/dates";
import { newId } from "@/utils/id";
import { buildXlsx, type Cell } from "@/utils/xlsx";
import { DRINK_NAME_MAX, saveDayNote } from "./drinks";
import { keepPhoto } from "./disk";
import { photoSource } from "./photos";
import { getSnapshot, saveEntities } from "./store";
import type { Drink, Entry, IconKind, Level } from "./types";

// Everything the user has entered, as one file, and back. The file is a copy to keep: an import only adds what isn't
// here yet and never changes or deletes anything. The account's settings aren't in it.

const APP = "AlcoList";
const VERSION = 1;

type FileDrink = Omit<Drink, "createdAt" | "updatedAt" | "photoId"> & { photo: string | null };
type FileEntry = Omit<Entry, "createdAt" | "updatedAt">;
type FileNote = { date: string; text: string; sober?: true };

const toDataUrl = async (uri: string) => {
  const response = await fetch(uri);
  if (!response.ok) throw new Error(`photo: ${response.status}`);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};

// missingPhotos: pictures kept only on the server, with no internet to get them.
export const exportData = async () => {
  let missingPhotos = 0;
  const drinks: FileDrink[] = [];
  for (const { id, name, iconKind, icon, color, photoId, hidden } of getSnapshot("drinks")) {
    let photo: string | null = null;
    if (iconKind === "photo" && photoId) {
      try {
        photo = await toDataUrl(await photoSource(photoId));
      } catch {
        missingPhotos += 1;
      }
    }
    drinks.push({ id, name, iconKind, icon, color, hidden, photo });
  }
  const entries: FileEntry[] = getSnapshot("entries").map(({ id, drinkId, level, volume, abv, price, currency, date, note, clientCreatedAt }) => ({
    id, drinkId, level, volume, abv, price, currency, date, note, clientCreatedAt,
  }));
  const dayNotes: FileNote[] = getSnapshot("dayNotes").flatMap(({ date, text, sober }) => (text || sober ? [{ date, text, ...(sober && { sober }) }] : []));
  const text = JSON.stringify({ app: APP, version: VERSION, exportedAt: new Date().toISOString(), drinks, entries, dayNotes }, null, 1);
  return { text, missingPhotos };
};

// A table to look at and count in, not to import back: a row per entry, and the days' notes on a second sheet.
export const exportToExcel = (t: (key: string) => string, nameOf: (drinkId: string) => string) => {
  const entries = [...getSnapshot("entries")].sort((a, b) => compareIso(a.date, b.date) || compareIso(a.clientCreatedAt, b.clientCreatedAt));
  const notes = getSnapshot("dayNotes").filter((note) => note.text).sort((a, b) => compareIso(a.date, b.date));
  const entryRows: Cell[][] = [
    [t("common.date"), t("common.drink"), `${t("entry.volume")}, ${t("entry.ml")}`, t("entry.abv"), t("entry.price"), t("common.currency"), t("entry.note")],
    ...entries.map((entry) => [{ day: entry.date }, nameOf(entry.drinkId), entry.volume, entry.abv, entry.price / 100, entry.currency, entry.note]),
  ];
  const noteRows: Cell[][] = [[t("common.date"), t("entry.note")], ...notes.map((note) => [{ day: note.date }, note.text])];
  return buildXlsx([
    { name: t("nav.calendar"), rows: entryRows, widths: [12, 24, 12, 10, 10, 10, 50] },
    { name: t("common.notes"), rows: noteRows, widths: [12, 80] },
  ]);
};

// --- import -------------------------------------------------------------------------------------------------------

// The same limits as the server's (backend/validations/entities.js): what it would refuse isn't taken at all.
type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const isInteger = (value: unknown, min: number, max: number): value is number => Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
export const isDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && toLocalDate(parseLocalDate(value)) === value;
const isColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const PHOTO_MAX = 2_000_000;

const readDrink = (raw: unknown): FileDrink | null => {
  if (!isObject(raw) || !isText(raw.id, 64) || !raw.id || !isText(raw.name, DRINK_NAME_MAX) || !raw.name.trim()) return null;
  const photo = isText(raw.photo, PHOTO_MAX) && PHOTO.test(raw.photo) ? raw.photo : null;
  const base = { id: raw.id, name: raw.name.trim(), hidden: raw.hidden === true, color: isColor(raw.color) ? raw.color : null };
  if (raw.iconKind === "photo" && photo) return { ...base, iconKind: "photo", icon: "", photo };
  if (raw.iconKind === "emoji" && isText(raw.icon, 32) && raw.icon.trim()) return { ...base, iconKind: "emoji", icon: raw.icon.trim(), photo: null };
  // A glass, also in place of a picture that isn't in the file.
  const glass = raw.iconKind === "glass" && isText(raw.icon, 32) && raw.icon in GLASSES ? raw.icon : BUILTIN_DRINKS[0].glass;
  return { ...base, iconKind: "glass", icon: glass, photo: null };
};

const readEntry = (raw: unknown): FileEntry | null => {
  if (!isObject(raw) || !isText(raw.drinkId, 64) || !isDate(raw.date)) return null;
  const { drinkId, date, level, volume, abv, price, currency, note, clientCreatedAt } = raw;
  if (!isInteger(level, 1, 3) || !isInteger(volume, 1, 20000) || !isInteger(price, 0, 1e12)) return null;
  if (abv !== null && !(typeof abv === "number" && abv >= 0 && abv <= 100)) return null;
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency) || !isText(note, 500)) return null;
  if (typeof clientCreatedAt !== "string" || Number.isNaN(Date.parse(clientCreatedAt))) return null;
  return {
    id: isText(raw.id, 64) ? raw.id : "",
    drinkId, date, level: level as Level, volume, abv, price, currency, note,
    clientCreatedAt: new Date(clientCreatedAt).toISOString(),
  };
};

const readNote = (raw: unknown): FileNote | null =>
  isObject(raw) && isDate(raw.date) && isText(raw.text, 1000) && (raw.text.trim() || raw.sober === true)
    ? { date: raw.date, text: raw.text, ...(raw.sober === true && { sober: true }) }
    : null;

const present = <T,>(value: T | null): value is T => value !== null;

const sameDrink = (drink: { name: string; iconKind: IconKind; icon: string; color: string | null }) =>
  drink.iconKind === "photo" ? `photo|${drink.name}` : [drink.iconKind, drink.name, drink.icon, drink.color].join("|");
const sameEntry = (entry: FileEntry) =>
  [entry.date, entry.drinkId, entry.volume, entry.price, entry.currency, new Date(entry.clientCreatedAt).toISOString()].join("|");

export type ImportPlan = { drinks: (Omit<Drink, "photoId"> & { photo: string | null })[]; entries: Entry[]; dayNotes: FileNote[] };

// What of the file isn't here yet; null: not a file of ours. New records get new ids: the server doesn't take back an
// id that was deleted, or one that belongs to another account.
export const planImport = (text: string): ImportPlan | null => {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(file) || file.app !== APP || typeof file.version !== "number" || file.version > VERSION) return null;
  if (!Array.isArray(file.drinks) || !Array.isArray(file.entries) || !Array.isArray(file.dayNotes)) return null;

  // Ids of drinks in the file -> ids here.
  const drinkIds = new Map(BUILTIN_DRINKS.map((drink) => [drink.key, drink.key]));
  const ownDrinks = getSnapshot("drinks");
  const ownIds = new Set(ownDrinks.map((drink) => drink.id));
  const ownLooks = new Map(ownDrinks.map((drink) => [sameDrink(drink), drink.id]));
  const drinks: ImportPlan["drinks"] = [];
  for (const drink of file.drinks.map(readDrink).filter(present)) {
    const known = ownIds.has(drink.id) ? drink.id : ownLooks.get(sameDrink(drink));
    const id = known ?? newId();
    drinkIds.set(drink.id, id);
    if (!known) drinks.push({ ...drink, id });
  }

  const ownEntries = getSnapshot("entries");
  const entryIds = new Set(ownEntries.map((entry) => entry.id));
  const entryKeys = new Set(ownEntries.map(sameEntry));
  const entries: Entry[] = [];
  for (const entry of file.entries.map(readEntry).filter(present)) {
    const drinkId = drinkIds.get(entry.drinkId);
    if (!drinkId || entryIds.has(entry.id)) continue;
    const moved = { ...entry, drinkId, id: newId() };
    if (!entryKeys.has(sameEntry(moved))) entries.push(moved);
  }

  const known = new Map(getSnapshot("dayNotes").map((note) => [note.date, note]));
  const dayNotes = file.dayNotes
    .map(readNote)
    .filter(present)
    .filter(({ date, text, sober }) => (text && !known.get(date)?.text) || (sober && !known.get(date)?.sober));
  return { drinks, entries, dayNotes };
};

// Drinks before the entries that use them. Stopped halfway, the same file can be imported again: it adds the rest.
export const runImport = async (plan: ImportPlan, userId: string) => {
  const drinks: Drink[] = [];
  for (const { photo, ...drink } of plan.drinks) {
    const photoId = photo ? newId() : null;
    if (photo && photoId) await keepPhoto(photoId, photo);
    drinks.push({ ...drink, photoId });
  }
  await saveEntities("drinks", drinks);
  await saveEntities("entries", plan.entries);
  const texts = new Map(getSnapshot("dayNotes").map((note) => [note.date, note.text]));
  for (const { date, text, sober } of plan.dayNotes) await saveDayNote(userId, date, { text: texts.get(date) || text, sober });
};
