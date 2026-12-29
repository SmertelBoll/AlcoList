import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { todayLocal } from "./dates";

const CHECK_EVERY_MS = 60_000;

// Today's date, kept right while the app stays open past midnight or comes back the next morning.
export const useToday = () => {
  const [today, setToday] = useState(todayLocal);
  useEffect(() => {
    const check = () => setToday(todayLocal());
    const timer = setInterval(check, CHECK_EVERY_MS);
    const subscription = AppState.addEventListener("change", (next) => next === "active" && check());
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return today;
};
