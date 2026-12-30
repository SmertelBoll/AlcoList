import type { ReactNode } from "react";
import { View } from "react-native";
import { spacing } from "@/theme/tokens";
import { useWide } from "@/utils/useWide";

// Two halves of a screen: side by side on a computer, one under the other on a phone. `gap` is between the cards;
// `stretch` makes both halves equally tall.
export function Columns({ left, right, gap = spacing.lg, stretch }: { left: ReactNode; right: ReactNode; gap?: number; stretch?: boolean }) {
  if (!useWide()) {
    return (
      <>
        {left}
        {right}
      </>
    );
  }
  const half = { flex: 1, minWidth: 0, gap } as const;
  return (
    <View style={{ flexDirection: "row", alignItems: stretch ? "stretch" : "flex-start", gap }}>
      <View style={half}>{left}</View>
      <View style={half}>{right}</View>
    </View>
  );
}
