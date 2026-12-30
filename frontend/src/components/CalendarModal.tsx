import { useState, type ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { DIALOG_WIDTH, radius, spacing } from "@/theme/tokens";
import { useBackLayer } from "@/utils/backLayer";
import { capitalize, formatMonthTitle, monthGrid, parseLocalDate, todayLocal, weekdayNames } from "@/utils/dates";
import { formatPeriod } from "@/utils/periods";
import { AppText } from "./AppText";
import { Button } from "./Button";

// A day that is chosen (or the ends of a range), and a day between the ends.
type Mark = "chosen" | "between" | null;

// Picks the day of an entry, in a small window over the form.
export function CalendarModal({ value, onClose, onChange }: { value: string; onClose: () => void; onChange: (date: string) => void }) {
  return (
    <CalendarWindow
      initial={value}
      markOf={(date) => (date === value ? "chosen" : null)}
      onClose={onClose}
      onDay={(date) => {
        onChange(date);
        onClose();
      }}
    />
  );
}

// Picks the first and the last day, in either order. The next tap after both starts over; one day alone will do too.
export function RangeModal({
  value,
  onClose,
  onChange,
}: {
  value: { start: string; end: string };
  onClose: () => void;
  onChange: (start: string, end: string) => void;
}) {
  const { t, lang } = useI18n();
  const today = todayLocal();
  const [picked, setPicked] = useState<{ start: string; end: string | null }>({ start: value.start, end: value.end < today ? value.end : today });
  const { start } = picked;
  const end = picked.end ?? start;

  const pick = (date: string) => {
    if (picked.end) setPicked({ start: date, end: null });
    else setPicked(date < start ? { start: date, end: start } : { start, end: date });
  };

  return (
    <CalendarWindow
      initial={end}
      withYears
      markOf={(date) => (date === start || date === end ? "chosen" : date > start && date < end ? "between" : null)}
      onClose={onClose}
      onDay={pick}
    >
      <AppText variant="label" style={{ textAlign: "center" }}>
        {formatPeriod({ kind: "custom", start, end }, lang)}
      </AppText>
      <Button
        title={t("common.apply")}
        onPress={() => {
          onChange(start, end);
          onClose();
        }}
      />
    </CalendarWindow>
  );
}

// One month at a time. Days after today can't be chosen: nothing has been drunk on them yet.
function CalendarWindow({
  initial: initialDate,
  markOf,
  withYears,
  onClose,
  onDay,
  children,
}: {
  initial: string;
  markOf: (date: string) => Mark;
  // Arrows that jump a whole year, for ranges far back.
  withYears?: boolean;
  onClose: () => void;
  onDay: (date: string) => void;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const firstDay = user?.settings.firstDayOfWeek ?? 1;
  const today = todayLocal();
  useBackLayer(onClose);

  const initial = parseLocalDate(initialDate);
  const [shown, setShown] = useState({ year: initial.getFullYear(), month: initial.getMonth() });
  const cells = monthGrid(shown.year, shown.month, firstDay);
  const now = parseLocalDate(today);
  const lastMonth = now.getFullYear() * 12 + now.getMonth();
  const isLast = shown.year * 12 + shown.month >= lastMonth;
  const shift = (delta: number) =>
    setShown(({ year, month }) => {
      const next = Math.min(year * 12 + month + delta, lastMonth);
      return { year: Math.floor(next / 12), month: next % 12 };
    });

  const arrow = (icon: "chevron-left" | "chevron-right" | "chevron-double-left" | "chevron-double-right", label: string, delta: number) => {
    const disabled = delta > 0 && isLast;
    return (
      <Pressable
        onPress={() => shift(delta)}
        disabled={disabled}
        hitSlop={withYears ? 0 : 8}
        accessibilityRole="button"
        accessibilityLabel={t(label)}
        style={{ paddingVertical: spacing.sm, paddingHorizontal: withYears ? spacing.xs : spacing.sm, opacity: disabled ? 0.3 : 1 }}
      >
        <MaterialCommunityIcons name={icon} size={28} color={colors.text} />
      </Pressable>
    );
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable
        onPress={onClose}
        accessibilityLabel={t("common.close")}
        style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: "center", padding: spacing.lg }}
      >
        {/* A tap inside, between the days, doesn't close it. */}
        <Pressable
          onPress={() => {}}
          accessibilityLabel={t("dates.pick")}
          style={{
            width: "100%",
            maxWidth: DIALOG_WIDTH,
            alignSelf: "center",
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            padding: spacing.md,
            gap: spacing.sm,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {withYears && arrow("chevron-double-left", "dates.previousYear", -12)}
            {arrow("chevron-left", "dates.previousMonth", -1)}
            <AppText variant="heading" style={{ flex: 1, textAlign: "center" }}>
              {capitalize(formatMonthTitle(shown.year, shown.month, lang))}
            </AppText>
            {arrow("chevron-right", "dates.nextMonth", 1)}
            {withYears && arrow("chevron-double-right", "dates.nextYear", 12)}
          </View>

          <View style={{ flexDirection: "row" }}>
            {weekdayNames(lang, firstDay).map((name) => (
              <AppText key={name} variant="caption" secondary style={{ width: `${100 / 7}%`, textAlign: "center" }}>
                {name}
              </AppText>
            ))}
          </View>

          {/* Room for six weeks in every month, so the arrows stay in place. */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", aspectRatio: 7 / 6 }}>
            {cells.map((date, index) => {
              if (!date) return <View key={`blank-${index}`} style={{ width: `${100 / 7}%`, aspectRatio: 1 }} />;
              const mark = markOf(date);
              const selected = mark === "chosen";
              const future = date > today;
              return (
                <Pressable
                  key={date}
                  onPress={() => onDay(date)}
                  disabled={future}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: future }}
                  style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 3, opacity: future ? 0.3 : 1 }}
                >
                  <View
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: radius.md,
                      backgroundColor: selected ? colors.accent : mark ? colors.selected : "transparent",
                      borderWidth: date === today && !selected ? 1.5 : 0,
                      borderColor: colors.text,
                    }}
                  >
                    <AppText color={selected ? colors.onAccent : colors.text}>{Number(date.slice(8))}</AppText>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
