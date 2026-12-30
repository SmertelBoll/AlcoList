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
  // A second line under it, for the year.
  axisYear?: string;
  // What a tap on the bar shows: which one it is and its value.
  title: string;
  text: string;
};

const HEIGHT = 140;

// Round numbers for the vertical axis: 1, 2 or 5 with zeros, at most four steps up to the highest column.
const axisStep = (max: number) => {
  for (let power = 1; ; power *= 10) for (const step of [1, 2, 5]) if (step * power * 4 >= max) return step * power;
};

type Props = {
  items: BarItem[];
  // A number of the axis; `top` is its highest one.
  format: (value: number, top: number) => string;
};

// Columns of one measure over an axis of round numbers. A tap on a column names it and its exact value above the chart, a
// second tap lets it go.
export function Bars({ items, format }: Props) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const highest = Math.max(...items.map((item) => item.value));
  const step = axisStep(highest);
  // With nothing to show the lines stay, but only the zero is named.
  const max = highest > 0 ? Math.ceil(highest / step) * step : 4;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, index) => max - index * step);
  const active = items.find((item) => item.key === picked);
  const hasYears = items.some((item) => item.axisYear);
  const gap = items.length > 14 ? 2 : 6;

  return (
    <View style={{ gap: 12, marginTop: -12 }}>
      {/* Always there, so the chart doesn't move when a column is chosen. */}
      <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, height: 22 }}>
        {active && (
          <>
            <AppText variant="label">{active.text}</AppText>
            <AppText variant="caption" secondary style={{ flex: 1 }} numberOfLines={1}>
              {active.title}
            </AppText>
          </>
        )}
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {/* Each number has no height of its own, so its middle is exactly on its line. */}
        <View style={{ height: HEIGHT, justifyContent: "space-between", alignItems: "flex-end" }}>
          {ticks.map((tick) => (
            <View key={tick} style={{ height: 0, justifyContent: "center" }}>
              <AppText variant="caption" secondary style={{ flexShrink: 0, fontSize: 11, lineHeight: 14 }}>
                {tick === 0 ? "0" : highest > 0 ? format(tick, max) : ""}
              </AppText>
            </View>
          ))}
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: HEIGHT, justifyContent: "space-between" }}>
            {ticks.map((tick) => (
              <View key={tick} style={{ height: 0 }}>
                <View style={{ height: 1, backgroundColor: colors.selected, opacity: tick === 0 ? 1 : 0.45 }} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", height: HEIGHT }}>
            {items.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => setPicked(item.key === picked ? null : item.key)}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}: ${item.text}`}
                accessibilityState={{ selected: item === active }}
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
                      opacity: !active || item === active ? 1 : 0.55,
                    }}
                  />
                )}
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: "row", paddingTop: 6 }}>
            {items.map((item) => (
              // Wider than its column, so a name under a narrow one isn't cut.
              <View key={item.key} style={{ flex: 1, alignItems: "center", height: hasYears ? 30 : 16 }}>
                {item.axis || item.axisYear ? (
                  <View style={{ position: "absolute", width: 56 }}>
                    <AppText variant="caption" secondary numberOfLines={1} style={{ textAlign: "center", fontSize: 11, lineHeight: 15 }}>
                      {item.axis || "\u00A0"}
                    </AppText>
                    {item.axisYear ? (
                      <AppText variant="caption" secondary numberOfLines={1} style={{ textAlign: "center", fontSize: 11, lineHeight: 15 }}>
                        {item.axisYear}
                      </AppText>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

export function ChartCard({ title, grow, children }: { title: string; grow?: boolean; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexGrow: grow ? 1 : 0, gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
      <AppText variant="heading">{title}</AppText>
      {children}
    </View>
  );
}
