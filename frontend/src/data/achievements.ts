import { useMemo } from "react";
import type { IconName } from "@/constants/appearance";
import { BUILTIN_DRINKS, MIX } from "@/constants/drinks";
import { useToday } from "@/utils/useToday";
import { parseLocalDate } from "@/utils/dates";
import { useCollection } from "./hooks";
import { useSocial, type Social } from "./social";
import type { Drink, Entry } from "./types";

// Nothing about them is stored: each is counted from the calendar, so old entries and imported ones count too.

const DAY_MS = 86_400_000;
const KINDS = BUILTIN_DRINKS.filter((drink) => drink.key !== MIX).length;
const FRIDAY = 5;
const MONDAY = 1;

type Facts = {
  sober: number;
  drinking: number;
  kinds: number;
  builtins: number;
  dayKinds: number;
  total: number;
  litres: number;
  own: number;
  times: (drinkId: string) => number;
  weekdays: (day: number) => number;
  some: (test: (entry: Entry) => boolean) => number;
  dryJanuary: number;
  friends: number;
  together: number;
  party: number;
  wins: number;
};

// hint: what to do, as a dictionary key with its number; or a drink entered that many times, or a weekday.
type Hint = { key: string } | { drink: string } | { weekday: number };
type Definition = { id: string; icon: IconName; goal: number; hint: Hint; value: (facts: Facts) => number };

const drink = (id: string, icon: IconName, drinkId: string, goal: number): Definition => ({ id, icon, goal, hint: { drink: drinkId }, value: (facts) => facts.times(drinkId) });
const count = (id: string, icon: IconName, key: keyof { [K in keyof Facts as Facts[K] extends number ? K : never]: true }, goal: number): Definition => ({
  id,
  icon,
  goal,
  hint: { key },
  value: (facts) => facts[key],
});
const weekday = (id: string, icon: IconName, day: number, goal: number): Definition => ({ id, icon, goal, hint: { weekday: day }, value: (facts) => facts.weekdays(day) });
const once = (id: string, icon: IconName, test: (entry: Entry) => boolean): Definition => ({ id, icon, goal: 1, hint: { key: id }, value: (facts) => facts.some(test) });

const on = (entry: Entry, ...days: string[]) => days.includes(entry.date.slice(5));

const DEFINITIONS: Definition[] = [
  count("sober7", "water", "sober", 7),
  count("sober30", "diamond-stone", "sober", 30),
  count("sober100", "meditation", "sober", 100),
  count("drinking7", "fire", "drinking", 7),
  count("drinking30", "party-popper", "drinking", 30),
  count("drinking100", "crown", "drinking", 100),
  { id: "dryJanuary", icon: "snowflake", goal: 1, hint: { key: "dryJanuary" }, value: (facts) => facts.dryJanuary },
  count("kinds5", "glass-wine", "kinds", 5),
  count("kinds10", "book-open-variant", "kinds", 10),
  count("allKinds", "eye-check", "builtins", KINDS),
  count("day3", "alert-decagram", "dayKinds", 3),
  count("day5", "flask", "dayKinds", 5),
  count("total1", "baby-bottle-outline", "total", 1),
  count("total100", "numeric-10-box-multiple", "total", 100),
  count("total500", "sofa", "total", 500),
  count("litres150", "bathtub", "litres", 150),
  drink("beer50", "beer", "beer", 50),
  drink("darkBeer15", "weather-night", "darkBeer", 15),
  drink("cocktail20", "glass-cocktail", "cocktail", 20),
  drink("wine25", "bat", "redWine", 25),
  drink("champagne10", "glass-flute", "champagne", 10),
  drink("vodka25", "cup", "vodka", 25),
  drink("whiskey25", "account-cowboy-hat", "whiskey", 25),
  drink("rum15", "skull-crossbones", "rum", 15),
  drink("tequila15", "cactus", "tequila", 15),
  drink("moonshine5", "barrel", "moonshine", 5),
  drink("absinthe1", "butterfly", "absinthe", 1),
  count("own1", "creation", "own", 1),
  weekday("monday10", "briefcase", MONDAY, 10),
  weekday("friday25", "calendar-star", FRIDAY, 25),
  once("friday13", "ghost", (entry) => entry.date.endsWith("-13") && parseLocalDate(entry.date).getDay() === FRIDAY),
  once("newYear", "pine-tree", (entry) => entry.drinkId === "champagne" && on(entry, "12-31", "01-01")),
  once("patrick", "clover", (entry) => (entry.drinkId === "beer" || entry.drinkId === "darkBeer") && on(entry, "03-17")),
  count("friends5", "account-heart", "friends", 5),
  count("together1", "handshake", "together", 1),
  count("together25", "glass-mug-variant", "together", 25),
  count("party3", "music", "party", 3),
  count("win1", "medal", "wins", 1),
  count("win10", "trophy", "wins", 10),
];

const factsOf = (entries: Entry[], drinks: Drink[], social: Social, today: string): Facts => {
  const days = new Map<string, Set<string>>();
  const times = new Map<string, number>();
  let volume = 0;
  for (const { date, drinkId, volume: ml } of entries) {
    const kinds = days.get(date);
    if (kinds) kinds.add(drinkId);
    else days.set(date, new Set([drinkId]));
    times.set(drinkId, (times.get(drinkId) ?? 0) + 1);
    volume += ml;
  }

  const numbers = [...days.keys()].sort().map((date) => Math.round(parseLocalDate(date).getTime() / DAY_MS));
  // Today isn't over yet, so it is no day without alcohol so far.
  const now = Math.round(parseLocalDate(today).getTime() / DAY_MS);
  let sober = 0;
  let drinking = numbers.length ? 1 : 0;
  let run = 1;
  numbers.forEach((day, index) => {
    const next = numbers[index + 1] ?? Math.max(now, day + 1);
    sober = Math.max(sober, next - day - 1);
    run = index > 0 && day - numbers[index - 1] === 1 ? run + 1 : 1;
    drinking = Math.max(drinking, run);
  });

  // Only Januaries that are over, in years the calendar was already kept before.
  const first = entries.reduce((earliest, { date }) => (date < earliest ? date : earliest), today);
  let dryJanuary = 0;
  for (let year = Number(first.slice(0, 4)) + 1; `${year}-01-31` < today; year += 1) {
    if (![...days.keys()].some((date) => date.startsWith(`${year}-01-`))) dryJanuary += 1;
  }

  const together = new Map<string, number>();
  for (const { date, status } of social.together) if (status === "accepted") together.set(date, (together.get(date) ?? 0) + 1);

  const kinds = [...times.keys()].filter((id) => id !== MIX);
  const builtin = new Set(BUILTIN_DRINKS.map(({ key }) => key));
  return {
    sober,
    drinking,
    kinds: kinds.length,
    builtins: kinds.filter((id) => builtin.has(id)).length,
    dayKinds: Math.max(0, ...[...days.values()].map((set) => [...set].filter((id) => id !== MIX).length)),
    total: entries.length,
    litres: Math.floor(volume / 1000),
    own: drinks.length,
    times: (id) => times.get(id) ?? 0,
    weekdays: (day) => [...days.keys()].filter((date) => parseLocalDate(date).getDay() === day).length,
    some: (test) => Number(entries.some(test)),
    dryJanuary,
    friends: social.friends.filter(({ status }) => status === "accepted").length,
    together: together.size,
    party: Math.max(0, ...together.values()),
    wins: social.wins,
  };
};

export type Achievement = Omit<Definition, "value"> & { value: number; earned: boolean };

export const useAchievements = (): Achievement[] => {
  const entries = useCollection("entries");
  const drinks = useCollection("drinks");
  const { social } = useSocial();
  const today = useToday();
  return useMemo(() => {
    const facts = factsOf(entries, drinks, social, today);
    return DEFINITIONS.map(({ value, ...rest }) => {
      const reached = Math.min(rest.goal, value(facts));
      return { ...rest, value: reached, earned: reached >= rest.goal };
    });
  }, [entries, drinks, social, today]);
};
