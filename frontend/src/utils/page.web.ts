import { startServiceWorker } from "./serviceWorker";

// The page behind the app and the phone's status bar take the app's own background, whichever theme is chosen in it.
export const paintPage = (background: string, text: string) => {
  document.documentElement.style.setProperty("--text", text);
  document.body.style.backgroundColor = background;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
};

// What the browser continues around the page (Chrome under the phone's buttons): the colour of the bar at the bottom,
// while a screen has one. An installed site can't choose it on Android: there it is the manifest's theme_color, one for
// both themes, so the manifest has none and Android takes white or black by the phone's own theme.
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
