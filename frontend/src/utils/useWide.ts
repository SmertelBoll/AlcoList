import { Platform, useWindowDimensions, type PressableStateCallbackType } from "react-native";
import { spacing } from "@/theme/tokens";

// A computer's window: the menu stays open at the side, the screens lay themselves out over the whole width.
const WIDE = 900;
export const useWide = () => useWindowDimensions().width >= WIDE && Platform.OS === "web";

// Room for a month and the chosen day beside it.
export const useRoomy = () => useWindowDimensions().width >= 1200 && Platform.OS === "web";

export const SIDEBAR_WIDTH = 260;
// On a very large monitor the screens stop growing here.
export const PAGE_WIDTH = 1400;
// Windows over the page.
export const WINDOW_WIDTH = 520;

// From the edge of a screen to what is in it.
export const usePagePadding = () => (useWide() ? spacing.lg : spacing.md);

// Pressed, or under the mouse.
export const isHot = (state: PressableStateCallbackType) => state.pressed || Boolean((state as { hovered?: boolean }).hovered);
