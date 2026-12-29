import { memo } from "react";
import { Pressable, View } from "react-native";
import { daySummary, type DrinkInfo } from "@/data/drinks";
import type { Entry } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius } from "@/theme/tokens";
import { formatDayTitle, monthGrid } from "@/utils/dates";
import { AppText } from "./AppText";
import { DrinkIcon, EmptyGlass } from "./DrinkIcon";

export const ROW_HEIGHT = 70;
export const MONTH_ROWS = 6;
const ICON = 40;

type Props = {
  year: number;
  month: number;
  width: number;
  firstDay: number;
  today: string;
  // Days up to this one with nothing entered count as days without alcohol.
  soberUntil: string;
  days: Map<string, Entry[]>;
  drinkOf: (id: string) => DrinkInfo;
  onDay: (date: string) => void;
};

// One month of the calendar. A day shows what was drunk; an empty glass when nothing was; and only its number while
// it isn't known yet: yesterday, today and the days to come.
export const MonthPage = memo(function MonthPage({ year, month, width, firstDay, today, soberUntil, days, drinkOf, onDay }: Props) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  const cell = { width: Math.floor(width / 7), height: ROW_HEIGHT, alignItems: "center", justifyContent: "flex-end", paddingBottom: 4 } as const;

  return (
    <View style={{ width, flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", justifyContent: "flex-start", paddingHorizontal: (width - cell.width * 7) / 2 }}>
      {monthGrid(year, month, firstDay).map((date, index) => {
        if (!date) return <View key={`blank-${index}`} style={cell} />;
        const entries = days.get(date);
        const number = String(Number(date.slice(8)));
        if (date > today) {
          return (
            <View key={date} style={cell}>
              <AppText variant="label" color={colors.textSecondary} style={{ opacity: 0.6, lineHeight: 22 }}>
                {number}
              </AppText>
            </View>
          );
        }
        const summary = entries ? daySummary(entries) : null;
        const drink = summary && drinkOf(summary.drinkId);
        return (
          <Pressable
            key={date}
            onPress={() => onDay(date)}
            accessibilityRole="button"
            accessibilityLabel={[formatDayTitle(date, lang), drink?.name].filter(Boolean).join(", ")}
            style={({ pressed }) => [cell, { borderRadius: radius.md, backgroundColor: pressed ? colors.selected : "transparent" }]}
          >
            {summary && drink ? <DrinkIcon look={drink.look} level={summary.level} size={ICON} /> : date <= soberUntil ? <EmptyGlass size={ICON} /> : null}
            <View style={{ minWidth: 26, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: date === today ? colors.accent : "transparent" }}>
              <AppText variant="label" color={date === today ? colors.onAccent : entries ? colors.text : colors.textSecondary}>
                {number}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
});
