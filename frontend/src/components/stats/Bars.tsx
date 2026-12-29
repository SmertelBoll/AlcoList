import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { AppText } from "../AppText";

export type BarItem = {
  key: string;
  value: number;
  // Under the bar; empty for the ones skipped to keep the axis readable.
  axis: string;
  // What a tap on the bar shows: which one it is and its value.
  title: string;
  text: string;
};

const HEIGHT = 140;

// Columns of one measure. A tap names the column and its exact value above the chart; until then the tallest one is
// named, so the chart has a scale without an axis of numbers.
export function Bars({ items, max: fixedMax }: { items: BarItem[]; max?: number }) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const highest = items.reduce((best, item) => (item.value > best.value ? item : best), items[0]);
  const max = fixedMax ?? highest.value;
  const active = items.find((item) => item.key === picked) ?? highest;
  const gap = items.length > 14 ? 2 : 6;

  return (
    <View style={{ gap: spacing.sm }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <AppText variant="label">{active.text}</AppText>
        <AppText variant="caption" secondary style={{ flex: 1 }} numberOfLines={1}>
          {active.title}
        </AppText>
      </View>
      <View>
        <View style={{ flexDirection: "row", height: HEIGHT, borderBottomWidth: 1, borderBottomColor: colors.selected }}>
          {items.map((item) => (
            <Pressable
              key={item.key}
              onPress={() => setPicked(item.key)}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}: ${item.text}`}
              style={{ flex: 1, justifyContent: "flex-end", paddingHorizontal: gap / 2 }}
            >
              {item.value > 0 && (
                <View
                  style={{
                    alignSelf: "center",
                    width: "100%",
                    maxWidth: 28,
                    height: Math.max(3, (item.value / max) * HEIGHT),
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4,
                    backgroundColor: colors.chart,
                    opacity: item.key === active.key ? 1 : 0.55,
                  }}
                />
              )}
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: "row", paddingTop: 6 }}>
          {items.map((item) => (
            // Wider than its column, so a number on a narrow one isn't cut.
            <View key={item.key} style={{ flex: 1, alignItems: "center", height: 16 }}>
              {item.axis ? (
                <View style={{ position: "absolute", width: 44 }}>
                  <AppText variant="caption" secondary numberOfLines={1} style={{ textAlign: "center", fontSize: 11 }}>
                    {item.axis}
                  </AppText>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
      <AppText variant="heading">{title}</AppText>
      {children}
    </View>
  );
}
