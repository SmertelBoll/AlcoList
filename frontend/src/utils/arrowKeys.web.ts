import { useEffect, useRef } from "react";
import { useIsFocused } from "expo-router";
import { hasBackLayer } from "./backLayer";

// The left and right arrows, while this screen is in front with no window over it.
export const useArrowKeys = (onArrow: (step: -1 | 1) => void) => {
  const focused = useIsFocused();
  const latest = useRef(onArrow);
  useEffect(() => {
    latest.current = onArrow;
  });
  useEffect(() => {
    if (!focused) return;
    const onKey = (event: KeyboardEvent) => {
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!step || event.altKey || event.ctrlKey || event.metaKey || hasBackLayer()) return;
      event.preventDefault();
      latest.current(step);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused]);
};
