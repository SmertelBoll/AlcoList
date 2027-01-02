import { memo } from "react";
import { Pressable, View } from "react-native";
import { daySummary, type DrinkInfo } from "@/data/drinks";
import type { Companion } from "@/data/social";
import type { Entry } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius } from "@/theme/tokens";
import { formatDayTitle, monthGrid } from "@/utils/dates";
import { AppText } from "./AppText";
import { Companions } from "./Companions";
import { DrinkIcon, EmptyGlass } from "./DrinkIcon";

// The lowest the calendar gets: six weeks, each with room for a small icon and the number. Below that the page scrolls.
export const MIN_MONTH_HEIGHT = 6 * 46;
const NUMBER_HEIGHT = 22;
const MAX_ICON = 52;

type Props = {
  year: number;
  month: number;
  width: number;
  height: number;
  firstDay: number;
  today: string;
  // Days up to this one with nothing entered count as days without alcohol.
  soberUntil: string;
  // Others marked as such.
  soberDays: Set<string>;
  days: Map<string, Entry[]>;
  // Who a day was drunk with.
  together?: Map<string, Companion[]>;
  drinkOf: (id: string) => DrinkInfo;
  onDay: (date: string) => void;
};

// One month of the calendar. A day shows what was drunk; an empty glass when nothing was; and only its number while
// it isn't known yet: yesterday, today and the days to come. The weeks share the whole height, so a month of five has
// taller rows than one of six and nothing below the calendar moves.
export const MonthPage = memo(function MonthPage({ year, month, width, height, firstDay, today, soberUntil, soberDays, days, together, drinkOf, onDay }: Props) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  const cells = monthGrid(year, month, firstDay);
  const row = Math.floor(height / Math.ceil(cells.length / 7));
  const icon = Math.min(MAX_ICON, row - NUMBER_HEIGHT - 6);
  const cell = { width: Math.floor(width / 7), height: row, alignItems: "center", justifyContent: "flex-end", paddingBottom: 4 } as const;

  return (
    <View style={{ width, flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", justifyContent: "flex-start", paddingHorizontal: (width - cell.width * 7) / 2 }}>
      {cells.map((date, index) => {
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
        const companions = together?.get(date);
        const summary = entries ? daySummary(entries) : null;
        const drink = summary && drinkOf(summary.drinkId);
        return (
          <Pressable
            key={date}
            onPress={() => onDay(date)}
            accessibilityRole="button"
            accessibilityLabel={[formatDayTitle(date, lang), drink?.name, ...(companions ?? []).map(({ person }) => person.name)].filter(Boolean).join(", ")}
            style={({ pressed }) => [cell, { borderRadius: radius.md, backgroundColor: pressed ? colors.selected : "transparent" }]}
          >
            {summary && drink ? <DrinkIcon look={drink.look} level={summary.level} size={icon} /> : date <= soberUntil || soberDays.has(date) ? <EmptyGlass size={icon} /> : null}
            <View style={{ minWidth: 26, height: NUMBER_HEIGHT, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: date === today ? colors.accent : "transparent" }}>
              <AppText variant="label" color={date === today ? colors.onAccent : entries ? colors.text : colors.textSecondary}>
                {number}
              </AppText>
            </View>
            {companions && (
              <View style={{ position: "absolute", top: 0, right: 0 }}>
                <Companions people={companions} size={18} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
});
