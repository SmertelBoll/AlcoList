import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BOTTOM_ACTION_SPACE, spacing } from "@/theme/tokens";
import { useWide } from "./useWide";

// Padding under scrolling content so the pinned bottom button (or the round "+") never covers the last field
// (spec 2.7). The button sits above the system navigation bar, so that height is added too.
export const useBottomSpace = () => {
  const inset = useSafeAreaInsets().bottom;
  // On a computer that button is in the header.
  return (useWide() ? spacing.lg : BOTTOM_ACTION_SPACE) + inset;
};
