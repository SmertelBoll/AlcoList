import { useCallback, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { daySummary, type DrinkInfo } from "@/data/drinks";
import type { Companion } from "@/data/social";
import type { Entry } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { capitalize, formatDayTitle, formatMonthTitle, monthGrid, weekdayNames } from "@/utils/dates";
import { useArrowKeys } from "@/utils/arrowKeys";
import { hasBackLayer } from "@/utils/backLayer";
import { isHot, useRoomy } from "@/utils/useWide";
import { useWheelSteps } from "@/utils/useWheelSteps";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { Companions } from "./Companions";
import { DrinkIcon, EmptyGlass } from "./DrinkIcon";
import { IconButton } from "./IconButton";
import { ScreenHeader } from "./ScreenHeader";
import { DayContent } from "./sheet/DaySheet";
import { useSheet, useSheetDay } from "./sheet/SheetProvider";

const PANEL_WIDTH = 340;
const NUMBER_ROOM = 34;
const CELL_PADDING = 4;
const ICON_GAP = 2;
const MAX_ICON = 72;
// An icon's width to its height (DrinkIcon's 48 x 56).
const ICON_RATIO = 48 / 56;

type Props = {
  year: number;
  month: number;
  firstDay: number;
  today: string;
  soberUntil: string;
  soberDays: Set<string>;
  days: Map<string, Entry[]>;
  together: Map<string, Companion[]>;
  drinkOf: (id: string) => DrinkInfo;
  // The month's numbers.
  tiles: ReactNode;
  onMove: (by: -1 | 1) => void;
  onToday: () => void;
  onPickMonth: () => void;
};

// The calendar on a computer: one month over the whole screen, with every drink of a day in it, and the chosen day beside
// it. A window too narrow for both opens the day over the calendar. The arrows and the wheel go from month to month.
export function CalendarDesk({ year, month, firstDay, today, soberUntil, soberDays, days, together, drinkOf, tiles, onMove, onToday, onPickMonth }: Props) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const roomy = useRoomy();
  const { openDay, addEntry, editEntry } = useSheet();
  const { day: opened, setDay } = useSheetDay();
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const day = opened || today;

  const cells = monthGrid(year, month, firstDay);
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) => Array.from({ length: 7 }, (_, i) => cells[week * 7 + i] ?? null));
  const icon = Math.max(24, Math.min(MAX_ICON, Math.floor(height / weeks.length) - NUMBER_ROOM - CELL_PADDING * 2));
  const fit = Math.max(1, Math.floor((width / 7 - CELL_PADDING * 2) / (icon * ICON_RATIO + ICON_GAP)));

  const card = useRef<ComponentRef<typeof View>>(null);
  // Not while a window is open over it.
  const onWheel = useCallback((by: 1 | -1) => !hasBackLayer() && onMove(by), [onMove]);
  useWheelSteps(card, onWheel);
  useArrowKeys(onMove);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={capitalize(formatMonthTitle(year, month, lang))}
        onTitle={{ label: t("dates.pickMonth"), onPress: onPickMonth }}
        left="none"
        right={
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginRight: spacing.sm }}>
            <IconButton icon="chevron-left" label={t("dates.previousMonth")} onPress={() => onMove(-1)} />
            <Button
              title={t("dates.today")}
              variant="secondary"
              style={{ minHeight: 40, paddingHorizontal: spacing.md }}
              onPress={() => {
                onToday();
                setDay(today);
              }}
            />
            <IconButton icon="chevron-right" label={t("dates.nextMonth")} onPress={() => onMove(1)} />
          </View>
        }
      />
      <View style={{ flex: 1, flexDirection: roomy ? "row" : "column", gap: spacing.md, padding: spacing.lg, paddingTop: spacing.sm }}>
        <View ref={card} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, overflow: "hidden" }}>
          <View style={{ flexDirection: "row", paddingVertical: 12 }}>
            {weekdayNames(lang, firstDay).map((name) => (
              <AppText key={name} variant="caption" secondary style={{ flex: 1, textAlign: "center", textTransform: "capitalize" }}>
                {name}
              </AppText>
            ))}
          </View>
          <View style={{ flex: 1 }} onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
            {weeks.map((week, row) => (
              <View key={row} style={{ flex: 1, flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.tonal }}>
                {week.map((date, column) => (
                  <View key={column} style={{ flex: 1, minWidth: 0, borderLeftWidth: column ? 1 : 0, borderLeftColor: colors.tonal }}>
                    {date && height > 0 && (
                      <Day
                        date={date}
                        entries={days.get(date)}
                        companions={together.get(date)}
                        isToday={date === today}
                        future={date > today}
                        sober={date <= soberUntil || soberDays.has(date)}
                        picked={roomy && date === day}
                        icon={icon}
                        fit={fit}
                        drinkOf={drinkOf}
                        onPick={roomy ? setDay : openDay}
                      />
                    )}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>
        {roomy ? (
          <View style={{ width: PANEL_WIDTH, gap: spacing.md }}>
            {tiles}
            <View style={{ flexShrink: 1, backgroundColor: colors.surface, borderRadius: radius.lg, overflow: "hidden" }}>
              <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.md, padding: spacing.md }}>
                <AppText variant="title" accessibilityRole="header" style={{ textAlign: "center" }}>
                  {formatDayTitle(day, lang)}
                </AppText>
                <DayContent date={day} onAdd={(drinkId) => addEntry(day, drinkId)} onEdit={editEntry} />
              </ScrollView>
            </View>
          </View>
        ) : (
          tiles
        )}
      </View>
    </View>
  );
}

type DayProps = {
  date: string;
  entries: Entry[] | undefined;
  companions: Companion[] | undefined;
  isToday: boolean;
  future: boolean;
  sober: boolean;
  picked: boolean;
  icon: number;
  // How many icons stand side by side.
  fit: number;
  drinkOf: (id: string) => DrinkInfo;
  onPick: (date: string) => void;
};

function Day({ date, entries, companions, isToday, future, sober, picked, icon, fit, drinkOf, onPick }: DayProps) {
  const { colors } = useTheme();
  const { lang } = useI18n();
  // Each drink when there's room for all, otherwise the day's one icon, as on a phone.
  const shown = !entries ? [] : entries.length <= fit ? entries.map(({ id, drinkId, level }) => ({ key: id, drinkId, level })) : [{ key: "day", ...daySummary(entries) }];
  const names = [...new Set((entries ?? []).map((entry) => drinkOf(entry.drinkId).name))];
  return (
    <Pressable
      onPress={() => onPick(date)}
      disabled={future}
      accessibilityRole="button"
      accessibilityLabel={[formatDayTitle(date, lang), ...names, ...(companions ?? []).map(({ person }) => person.name)].join(", ")}
      aria-pressed={picked}
      style={(state) => ({ flex: 1, padding: CELL_PADDING, overflow: "hidden", backgroundColor: picked ? colors.tonal : !future && isHot(state) ? colors.background : "transparent" })}
    >
      <View style={{ alignSelf: "flex-start", minWidth: 26, height: 26, paddingHorizontal: 5, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: isToday ? colors.accent : "transparent" }}>
        <AppText variant="label" color={isToday ? colors.onAccent : entries || picked ? colors.text : colors.textSecondary} style={{ opacity: future ? 0.6 : 1 }}>
          {Number(date.slice(8))}
        </AppText>
      </View>
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: ICON_GAP }}>
        {shown.map(({ key, drinkId, level }) => (
          <DrinkIcon key={key} look={drinkOf(drinkId).look} level={level} size={icon} />
        ))}
        {!entries && !future && sober && <EmptyGlass size={icon} />}
      </View>
      {companions && (
        <View style={{ position: "absolute", top: CELL_PADDING, right: CELL_PADDING }}>
          <Companions people={companions} size={24} />
        </View>
      )}
    </Pressable>
  );
}
