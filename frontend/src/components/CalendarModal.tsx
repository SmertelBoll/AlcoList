import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { DIALOG_WIDTH, radius, spacing } from "@/theme/tokens";
import { useBackLayer } from "@/utils/backLayer";
import { capitalize, formatMonthTitle, monthGrid, parseLocalDate, todayLocal, weekdayNames } from "@/utils/dates";
import { AppText } from "./AppText";

// A small window over the form that picks the day of an entry. Days after today can't be chosen: nothing has been drunk on them yet.
export function CalendarModal({ value, onClose, onChange }: { value: string; onClose: () => void; onChange: (date: string) => void }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const firstDay = user?.settings.firstDayOfWeek ?? 1;
  const today = todayLocal();
  useBackLayer(onClose);

  const initial = parseLocalDate(value);
  const [shown, setShown] = useState({ year: initial.getFullYear(), month: initial.getMonth() });
  const shift = (delta: number) =>
    setShown(({ year, month }) => {
      const next = new Date(year, month + delta, 1, 12);
      return { year: next.getFullYear(), month: next.getMonth() };
    });

  const cells = monthGrid(shown.year, shown.month, firstDay);
  const now = parseLocalDate(today);
  const isLast = shown.year * 12 + shown.month >= now.getFullYear() * 12 + now.getMonth();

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
            <Pressable onPress={() => shift(-1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("dates.previousMonth")} style={{ padding: spacing.sm }}>
              <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
            </Pressable>
            <AppText variant="heading" style={{ flex: 1, textAlign: "center" }}>
              {capitalize(formatMonthTitle(shown.year, shown.month, lang))}
            </AppText>
            <Pressable
              onPress={() => shift(1)}
              disabled={isLast}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("dates.nextMonth")}
              style={{ padding: spacing.sm, opacity: isLast ? 0.3 : 1 }}
            >
              <MaterialCommunityIcons name="chevron-right" size={28} color={colors.text} />
            </Pressable>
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
              const selected = date === value;
              const future = date > today;
              return (
                <Pressable
                  key={date}
                  onPress={() => {
                    onChange(date);
                    onClose();
                  }}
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
                      backgroundColor: selected ? colors.accent : "transparent",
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
        </Pressable>
      </Pressable>
    </Modal>
  );
}
