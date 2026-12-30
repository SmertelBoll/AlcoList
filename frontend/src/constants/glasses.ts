// The glasses drinks are drawn in, on a 48 x 56 grid. Open icon sets have only flat silhouettes, with no separate liquid,
// so these are our own: `bowl` is both the outline and the shape the liquid is cut to; the liquid stands between
// `top` (full) and `bottom`, the very bottom of the bowl: any gap there looks like an empty base.
export type Glass = { bowl: string; stem?: string; details?: string; top: number; bottom: number };

const foot = (from: number, half = 10) => `M24 ${from}V53M${24 - half} 53H${24 + half}`;

export const GLASSES = {
  pint: { bowl: "M12 3H36C37 14 32 21 32.5 31C33 41 35 46 33.5 53H14.5C13 46 15 41 15.5 31C16 21 11 14 12 3Z", top: 7, bottom: 53 },
  mug: { bowl: "M8 8H33V50A3 3 0 0 1 30 53H11A3 3 0 0 1 8 50Z", stem: "M33 18H37A5 5 0 0 1 42 23V35A5 5 0 0 1 37 40H33", top: 12, bottom: 53 },
  wine: { bowl: "M11 3H37C40 18 35 31 24 31C13 31 8 18 11 3Z", stem: foot(31), top: 9, bottom: 31 },
  tulip: { bowl: "M16 3H32C36 17 33 32 24 32C15 32 12 17 16 3Z", stem: foot(32, 9), top: 9, bottom: 32 },
  flute: { bowl: "M17 3H31C32 20 30 36 24 36C18 36 16 20 17 3Z", stem: foot(36, 8), top: 7, bottom: 36 },
  martini: { bowl: "M6 12H42L24 34Z", stem: foot(34), top: 15, bottom: 34 },
  balloon: { bowl: "M13 4H35C43 14 38 32 24 32C10 32 5 14 13 4Z", stem: foot(32), top: 9, bottom: 32 },
  snifter: { bowl: "M17 8H31C32 15 40 19 40 29C40 38 33 43 24 43C15 43 8 38 8 29C8 19 16 15 17 8Z", stem: foot(43), top: 19, bottom: 43 },
  cordial: { bowl: "M15 13H33C33 26 30 34 24 34C18 34 15 26 15 13Z", stem: foot(34, 8), top: 17, bottom: 34 },
  stemShot: { bowl: "M14 14H34L29.5 38H18.5Z", stem: foot(38, 8), top: 18, bottom: 38 },
  absinthe: { bowl: "M11 9H37L31 33H17Z", stem: foot(33), top: 13, bottom: 33 },
  shot: { bowl: "M12 20H36L32.5 53H15.5Z", top: 24, bottom: 53 },
  tumbler: { bowl: "M7 19H41L38 53H10Z", top: 24, bottom: 53 },
  highball: { bowl: "M12 7H36L33.5 53H14.5Z", top: 12, bottom: 53 },
  faceted: { bowl: "M10 9H38L34 53H14Z", details: "M11.4 21H36.6M17.5 22L19 52M24 22V52M30.5 22L29 52", top: 14, bottom: 53 },
  bottle: { bowl: "M20 3H28V14C28 20 34 21 34 29V50A3 3 0 0 1 31 53H17A3 3 0 0 1 14 50V29C14 21 20 20 20 14Z", top: 16, bottom: 53 },
  can: { bowl: "M15 4H33L36 9V48L33 53H15L12 48V9Z", details: "M12.5 9H35.5M12.5 48H35.5", top: 10, bottom: 48 },
} satisfies Record<string, Glass>;

export type GlassKey = keyof typeof GLASSES;
export const GLASS_KEYS = Object.keys(GLASSES) as GlassKey[];
export const isGlass = (key: string): key is GlassKey => key in GLASSES;
