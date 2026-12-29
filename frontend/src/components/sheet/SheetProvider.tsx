import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Keyboard, View } from "react-native";
import { startingValues } from "@/data/drinks";
import { getSnapshot } from "@/data/store";
import type { Drink, Entry } from "@/data/types";
import { compareIso } from "@/utils/dates";
import { amountToInput } from "@/utils/money";
import { useAuth } from "@/auth/AuthProvider";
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

type SheetApi = { openDay: (date: string) => void; openOwnDrink: (drink: Drink | null) => void };

const SheetContext = createContext<SheetApi | null>(null);

const numberToInput = (value: number | null) => (value === null ? "" : String(value));

export function SheetProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [date, setDate] = useState("");
  const [step, setStep] = useState<Step | null>(null);
  const [draft, setDraft] = useState<EntryDraft | null>(null);

  const api = useMemo<SheetApi>(
    () => ({
      openDay: (day) => {
        setDate(day);
        setStep({ name: "day" });
      },
      openOwnDrink: (drink) => setStep({ name: "own", drink, from: "outside" }),
    }),
    []
  );

  const go = useCallback((next: Step | null) => {
    Keyboard.dismiss();
    setStep(next);
  }, []);
  const close = useCallback(() => go(null), [go]);

  const chosen = (drinkId: string) => {
    const { level, volume, abv } = startingValues(drinkId);
    return { drinkId, level, volume: numberToInput(volume), abv: numberToInput(abv) };
  };

  const addEntry = (drinkId: string) => {
    // The currency of the newest entry: abroad it stays the local one until changed back.
    const newest = [...getSnapshot("entries")].sort((a, b) => compareIso(b.clientCreatedAt, a.clientCreatedAt))[0];
    setDraft({ base: null, ...chosen(drinkId), price: "", currency: newest?.currency ?? user?.baseCurrency ?? "USD", date, note: "" });
    go({ name: "entry" });
  };

  const editEntry = (entry: Entry) => {
    setDraft({
      base: entry,
      drinkId: entry.drinkId,
      level: entry.level,
      volume: String(entry.volume),
      abv: numberToInput(entry.abv),
      price: entry.price ? amountToInput(entry.price) : "",
      currency: entry.currency,
      date: entry.date,
      note: entry.note,
    });
    go({ name: "entry" });
  };

  const pickDrink = (drinkId: string) => {
    // Another drink brings its own usual amount and strength; the price, day and note stay.
    setDraft((current) => (current && current.drinkId !== drinkId ? { ...current, ...chosen(drinkId) } : current));
    go({ name: "entry" });
  };

  return (
    <SheetContext.Provider value={api}>
      <View style={{ flex: 1 }}>
        {children}
        {step?.name === "day" && <DaySheet date={date} onClose={close} onAdd={addEntry} onEdit={editEntry} />}
        {step?.name === "entry" && draft && (
          <EntrySheet
            draft={draft}
            onChange={(patch) => setDraft((current) => (current ? { ...current, ...patch } : current))}
            onPickDrink={() => go({ name: "pick" })}
            onBack={() => go({ name: "day" })}
            onClose={close}
            onDone={(day) => {
              // The entry may have been moved to another day: that day is shown, with the entry in it.
              setDate(day);
              go({ name: "day" });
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
    </SheetContext.Provider>
  );
}

export const useSheet = () => {
  const value = useContext(SheetContext);
  if (!value) throw new Error("useSheet outside SheetProvider");
  return value;
};
