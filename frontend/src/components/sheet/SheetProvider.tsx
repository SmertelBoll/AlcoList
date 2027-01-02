import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Keyboard, View } from "react-native";
import { startingValues } from "@/data/drinks";
import { getSnapshot } from "@/data/store";
import type { Drink, Entry } from "@/data/types";
import { compareIso } from "@/utils/dates";
import { amountToInput } from "@/utils/money";
import { useAuth } from "@/auth/AuthProvider";
import { useRoomy } from "@/utils/useWide";
import { DaySheet } from "./DaySheet";
import { DrinkPickerSheet } from "./DrinkPickerSheet";
import { EntrySheet, type EntryDraft } from "./EntrySheet";
import { OwnDrinkSheet } from "./OwnDrinkSheet";

// What the sliding window shows. The steps of adding a drink replace each other inside it: day -> entry -> choosing the
// drink -> an own drink. The unsaved entry lives here, so it survives those steps.
type Step =
  | { name: "day" }
  | { name: "entry" }
  | { name: "pick" }
  // from: where it goes back to; the profile opens it on its own.
  | { name: "own"; drink: Drink | null; from: "pick" | "outside" };

type SheetApi = {
  openDay: (date: string) => void;
  openOwnDrink: (drink: Drink | null) => void;
  addEntry: (date: string, drinkId: string) => void;
  editEntry: (entry: Entry) => void;
};

const SheetContext = createContext<SheetApi | null>(null);
// The day opened last ("" for none yet). Apart from the rest, so the phone's calendar isn't redrawn with it.
const DayContext = createContext<{ day: string; setDay: (date: string) => void } | null>(null);

const numberToInput = (value: number | null) => (value === null ? "" : String(value));

const chosen = (drinkId: string) => {
  const { level, volume, abv } = startingValues(drinkId);
  return { drinkId, level, volume: numberToInput(volume), abv: numberToInput(abv) };
};

const edited = (draft: EntryDraft, patch: Partial<EntryDraft>): EntryDraft => {
  const next = { ...draft, ...patch };
  const own = { ...draft.own };
  if ("level" in patch) own.level = next.level;
  if ("volume" in patch) own.volume = next.volume;
  if ("abv" in patch) own.abv = next.abv;
  return { ...next, own };
};

export function SheetProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [date, setDate] = useState("");
  const [step, setStep] = useState<Step | null>(null);
  const [draft, setDraft] = useState<EntryDraft | null>(null);

  // On a computer the day stands beside the calendar: there is no day's window to go back to.
  const beside = useRoomy();
  const baseCurrency = user?.baseCurrency;

  const go = useCallback((next: Step | null) => {
    Keyboard.dismiss();
    setStep(next);
  }, []);
  const close = useCallback(() => go(null), [go]);

  const api = useMemo<SheetApi>(
    () => ({
      openDay: (day) => {
        setDate(day);
        setStep({ name: "day" });
      },
      openOwnDrink: (drink) => setStep({ name: "own", drink, from: "outside" }),
      addEntry: (day, drinkId) => {
        // The currency of the newest entry: abroad it stays the local one until changed back.
        const newest = [...getSnapshot("entries")].sort((a, b) => compareIso(b.clientCreatedAt, a.clientCreatedAt))[0];
        setDraft({ base: null, ...chosen(drinkId), price: "", currency: newest?.currency ?? baseCurrency ?? "USD", date: day, note: "", own: {} });
        go({ name: "entry" });
      },
      editEntry: (entry) => {
        const own = { level: entry.level, volume: String(entry.volume), abv: numberToInput(entry.abv) };
        setDraft({
          base: entry,
          drinkId: entry.drinkId,
          ...own,
          own,
          price: entry.price ? amountToInput(entry.price) : "",
          currency: entry.currency,
          date: entry.date,
          note: entry.note,
        });
        go({ name: "entry" });
      },
    }),
    [baseCurrency, go]
  );
  const dayApi = useMemo(() => ({ day: date, setDay: setDate }), [date]);

  const pickDrink = (drinkId: string) => {
    // Another drink brings its usual amount and strength only where nothing was entered yet.
    setDraft((current) => (current && current.drinkId !== drinkId ? { ...current, ...chosen(drinkId), ...current.own } : current));
    go({ name: "entry" });
  };

  return (
    <SheetContext.Provider value={api}>
      <DayContext.Provider value={dayApi}>
      <View style={{ flex: 1 }}>
        {children}
        {step?.name === "day" && <DaySheet date={date} onClose={close} onAdd={(drinkId) => api.addEntry(date, drinkId)} onEdit={api.editEntry} />}
        {step?.name === "entry" && draft && (
          <EntrySheet
            draft={draft}
            onChange={(patch) => setDraft((current) => (current ? edited(current, patch) : current))}
            onPickDrink={() => go({ name: "pick" })}
            onBack={beside ? undefined : () => go({ name: "day" })}
            onClose={close}
            onDone={(day) => {
              // The entry may have been moved to another day: that day is shown, with the entry in it.
              setDate(day);
              go(beside ? null : { name: "day" });
            }}
          />
        )}
        {step?.name === "pick" && (
          <DrinkPickerSheet
            selected={draft?.drinkId ?? null}
            onPick={pickDrink}
            onOwn={(drink) => go({ name: "own", drink, from: "pick" })}
            onBack={() => go({ name: "entry" })}
            onClose={close}
          />
        )}
        {step?.name === "own" && (
          <OwnDrinkSheet
            drink={step.drink}
            onBack={step.from === "pick" ? () => go({ name: "pick" }) : undefined}
            onClose={close}
            onSaved={(drinkId) => (step.from === "pick" ? pickDrink(drinkId) : close())}
            onRemoved={() => go(step.from === "pick" ? { name: "pick" } : null)}
          />
        )}
      </View>
      </DayContext.Provider>
    </SheetContext.Provider>
  );
}

export const useSheet = () => {
  const value = useContext(SheetContext);
  if (!value) throw new Error("useSheet outside SheetProvider");
  return value;
};

export const useSheetDay = () => {
  const value = useContext(DayContext);
  if (!value) throw new Error("useSheetDay outside SheetProvider");
  return value;
};
