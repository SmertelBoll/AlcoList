import { startServiceWorker } from "./serviceWorker";

// The phone's status bar continues whatever is at the top of the screen: the header of the screen that is open, or the
// app's background where there is none. The latest header is the one on top.
let pageColor = "";
const tops: { color: string }[] = [];
const paintStatusBar = () => {
  const color = tops.at(-1)?.color ?? pageColor;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", color));
};

// Returns what to call when this header is gone.
export const paintTop = (color: string) => {
  const top = { color };
  tops.push(top);
  paintStatusBar();
  return () => {
    tops.splice(tops.indexOf(top), 1);
    paintStatusBar();
  };
};

// The page behind the app takes the app's own background, whichever theme is chosen in it.
export const paintPage = (background: string, text: string, dark: boolean) => {
  document.documentElement.style.setProperty("--text", text);
  document.body.style.backgroundColor = background;
  pageColor = background;
  paintStatusBar();
  // Android paints the bar under an installed site with the manifest's theme_color, the colour of our own bottom bar. It
  // is one colour per manifest, so each theme has its own; the phone takes the new one a while after a change of theme.
  const manifest = dark ? "/manifest.webmanifest" : "/manifest-light.webmanifest";
  const link = document.querySelector('link[rel="manifest"]');
  if (link && link.getAttribute("href") !== manifest) link.setAttribute("href", manifest);
};

// What the browser continues around the page (Chrome under the phone's buttons): the colour of the bar at the bottom,
// while a screen has one.
export const paintEdge = (color: string | null) => {
  document.documentElement.style.backgroundColor = color ?? "";
};

// iPhone lays its keyboard over the page without telling the layout: the app is shortened to what is left visible.
// (Android does it by itself: interactive-widget in public/index.html.)
const KEYBOARD_AT_LEAST = 120;
const followKeyboard = () => {
  const view = window.visualViewport;
  const root = document.getElementById("root");
  if (!view || !root) return;
  view.addEventListener("resize", () => {
    const keyboard = view.scale < 1.05 && window.innerHeight - view.height > KEYBOARD_AT_LEAST;
    root.style.flex = keyboard ? "none" : "";
    root.style.width = keyboard ? "100%" : "";
    root.style.height = keyboard ? `${view.height}px` : "";
    if (keyboard) window.scrollTo(0, 0);
  });
};

// Another tab signed out, or signed in as someone else: this one starts over with what is stored now.
const followSignIn = () => {
  const idOf = (user: string | null) => {
    try {
      return user ? (JSON.parse(user) as { id: string }).id : null;
    } catch {
      return null;
    }
  };
  window.addEventListener("storage", (event) => {
    if (event.key === null || (event.key === "auth.user" && idOf(event.newValue) !== idOf(event.oldValue))) window.location.reload();
  });
};

export const startPage = () => {
  followKeyboard();
  followSignIn();
  // Asks the browser not to clear the records when it runs out of space.
  navigator.storage?.persist?.().catch(() => {});
  if (!__DEV__) startServiceWorker();
};
