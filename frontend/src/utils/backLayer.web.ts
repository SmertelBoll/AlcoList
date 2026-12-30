import { useEffect, useRef } from "react";

// In a browser, Back (the button, the phone's gesture) and Escape close the topmost window instead of leaving the screen.
// While any window is open, one extra step sits on top of the browser's history: Back takes that step away, and here
// it is turned into "close". The router never hears about it.

type Layer = { onBack: () => void };

const layers: Layer[] = [];
let guarded = false;
// Our own step back, after a window was closed another way.
let ignoreNext = false;

export const hasBackLayer = () => layers.length > 0;

const settle = () => {
  if (layers.length && !guarded) {
    guarded = true;
    window.history.pushState({ ...window.history.state, window: true }, "");
  } else if (!layers.length && guarded) {
    guarded = false;
    // Unless the router has already moved on: then the extra step is behind the new screen.
    if (window.history.state?.window) {
      ignoreNext = true;
      window.history.back();
    }
  }
};

// After the current update: one step of the sliding window replaces another within it.
const settleSoon = () => setTimeout(settle, 0);

if (typeof window !== "undefined") {
  window.addEventListener(
    "popstate",
    (event) => {
      if (ignoreNext) {
        ignoreNext = false;
        event.stopImmediatePropagation();
        // Another window may have opened in the meantime.
        settleSoon();
      } else if (guarded) {
        guarded = false;
        event.stopImmediatePropagation();
        layers.at(-1)?.onBack();
        settleSoon();
      }
    },
    true
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !layers.length) return;
      event.stopImmediatePropagation();
      layers.at(-1)!.onBack();
    },
    true
  );
}

export const useBackLayer = (onBack: () => void, active = true) => {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    if (!active) return;
    const layer = { onBack: () => latest.current() };
    layers.push(layer);
    settleSoon();
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      settleSoon();
    };
  }, [active]);
};
