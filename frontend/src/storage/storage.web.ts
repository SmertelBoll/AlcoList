import type { KeyValueStore } from "./types";

// The site: a browser has nothing like SecureStore, so both are localStorage. (A cookie the page can't read isn't an
// option: the server is on another domain, and Safari drops such cookies.) What protects the token is the page's
// security policy (scripts/build-web.js: only the site's own code runs) and that it changes with every refresh.
const webStore: KeyValueStore = {
  get: async (key) => globalThis.localStorage?.getItem(key) ?? null,
  set: async (key, value) => globalThis.localStorage?.setItem(key, value),
  remove: async (key) => globalThis.localStorage?.removeItem(key),
};

export const secureStorage = webStore;
export const storage = webStore;
