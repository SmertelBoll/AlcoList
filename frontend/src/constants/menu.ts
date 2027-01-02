import type { IconName } from "./appearance";

export type MenuRoute = "index" | "stats" | "friends" | "contests" | "achievements" | "profile";

type MenuItem = { route: MenuRoute; href: "/" | "/stats" | "/friends" | "/contests" | "/achievements" | "/profile"; label: string; icon: IconName };

// The side menu, on a phone and on a computer.
export const MENU: MenuItem[] = [
  { route: "index", href: "/", label: "nav.calendar", icon: "calendar-month" },
  { route: "stats", href: "/stats", label: "nav.stats", icon: "chart-bar" },
  { route: "friends", href: "/friends", label: "nav.friends", icon: "account-group" },
  { route: "contests", href: "/contests", label: "nav.contests", icon: "sword-cross" },
  { route: "achievements", href: "/achievements", label: "nav.achievements", icon: "trophy" },
  { route: "profile", href: "/profile", label: "nav.profile", icon: "account" },
];

// What is opened from a screen of the menu keeps that screen marked.
export const menuRouteOf = (path: string): MenuRoute => {
  const own = MENU.find((item) => item.href === path);
  if (own) return own.route;
  if (path.startsWith("/friend/")) return "friends";
  if (path === "/new-contest") return "contests";
  // Password and sessions.
  return "profile";
};
