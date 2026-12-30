import type { GlassKey } from "./glasses";

// What a drink's glass is trimmed with (drawn in components/DrinkIcon.tsx).
export type Garnish = "foam" | "darkFoam" | "lemonStraw" | "apple" | "lime" | "ice" | "iceLime" | "berries" | "sugar" | "beans" | "bubbles" | "cherry" | "letterR";

export type BuiltinDrink = {
  key: string;
  glass: GlassKey;
  color: string;
  garnish?: Garnish;
  // What a new entry starts with until the user has entered this drink once.
  volume: number;
  abv: number | null;
};

// "mix" is several different drinks at once: its own entry, and the calendar's icon for a day with different drinks.
export const MIX = "mix";

// Names are dictionary keys: "drink.<key>". The order is the one offered before there's anything to rank by.
export const BUILTIN_DRINKS: BuiltinDrink[] = [
  { key: "beer", glass: "pint", color: "#FFC53D", garnish: "foam", volume: 500, abv: 5 },
  { key: "darkBeer", glass: "pint", color: "#7A1F10", garnish: "darkFoam", volume: 500, abv: 5 },
  { key: "cocktail", glass: "martini", color: "#1FD6A8", garnish: "lemonStraw", volume: 300, abv: 12 },
  { key: "cider", glass: "highball", color: "#F2A541", garnish: "apple", volume: 500, abv: 5 },
  { key: "revo", glass: "can", color: "#B3201F", garnish: "letterR", volume: 500, abv: 8.5 },
  { key: "liqueur", glass: "cordial", color: "#C2347A", garnish: "cherry", volume: 50, abv: 25 },
  { key: "redWine", glass: "wine", color: "#A3123A", volume: 150, abv: 13 },
  { key: "whiteWine", glass: "tulip", color: "#EBDD7A", volume: 150, abv: 12 },
  { key: "champagne", glass: "flute", color: "#F3D98B", garnish: "bubbles", volume: 150, abv: 12 },
  { key: "tequila", glass: "shot", color: "#E3B04B", garnish: "lime", volume: 50, abv: 38 },
  { key: "vodka", glass: "stemShot", color: "#9FD8F2", volume: 50, abv: 40 },
  { key: "cognac", glass: "snifter", color: "#B5561C", volume: 50, abv: 40 },
  { key: "whiskey", glass: "tumbler", color: "#D98324", garnish: "ice", volume: 50, abv: 40 },
  { key: "rum", glass: "highball", color: "#8A3B12", garnish: "iceLime", volume: 50, abv: 40 },
  { key: "moonshine", glass: "faceted", color: "#C9D6DB", volume: 50, abv: 45 },
  { key: "absinthe", glass: "absinthe", color: "#6CCB3F", garnish: "sugar", volume: 30, abv: 70 },
  { key: "gin", glass: "balloon", color: "#A9E3DD", garnish: "berries", volume: 50, abv: 40 },
  { key: "sambuca", glass: "shot", color: "#C5CFF5", garnish: "beans", volume: 40, abv: 40 },
  { key: MIX, glass: "pint", color: "#FFC53D", volume: 500, abv: null },
];
