import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { DIALOG_WIDTH, radius, spacing } from "@/theme/tokens";
import { useBackLayer } from "@/utils/backLayer";
import { formatMonthName, parseLocalDate, todayLocal } from "@/utils/dates";
import { isHot } from "@/utils/useWide";
import { AppText } from "./AppText";
import { IconButton } from "./IconButton";

// Months are counted from year 0 here: year * 12 + month (0-11).
export const monthIndex = (year: number, month: number) => year * 12 + month;

const YEARS_SHOWN = 12;

// Goes to any month: the twelve of one year, and on a tap on the year, twelve years to choose from.
export function MonthModal({ value, first, last, onClose, onChange }: { value: number; first: number; last: number; onClose: () => void; onChange: (month: number) => void }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  useBackLayer(onClose);
  const chosenYear = Math.floor(value / 12);
  const [year, setYear] = useState(chosenYear);
  // The first of the years offered; null while months are.
  const [yearsFrom, setYearsFrom] = useState<number | null>(null);

  const now = parseLocalDate(todayLocal());
  const current = monthIndex(now.getFullYear(), now.getMonth());
  const firstYear = Math.floor(first / 12);
  const lastYear = Math.floor(last / 12);

  const cells =
    yearsFrom === null
      ? Array.from({ length: 12 }, (_, month) => {
          const index = monthIndex(year, month);
          return {
            key: index,
            text: formatMonthName(year, month, lang),
            chosen: index === value,
            now: index === current,
            off: index < first || index > last,
            onPress: () => {
              onChange(index);
              onClose();
            },
          };
        })
      : Array.from({ length: YEARS_SHOWN }, (_, i) => {
          const item = yearsFrom + i;
          return {
            key: item,
            text: String(item),
            chosen: item === chosenYear,
            now: item === now.getFullYear(),
            off: item < firstYear || item > lastYear,
            onPress: () => {
              setYear(item);
              setYearsFrom(null);
            },
          };
        });

  const yearsLabel = (from: number) => `${from} – ${from + YEARS_SHOWN - 1}`;
  const title = yearsFrom === null ? String(year) : yearsLabel(yearsFrom);
  const arrow = (by: -1 | 1) => {
    const off = yearsFrom === null ? year + by < firstYear || year + by > lastYear : by < 0 ? yearsFrom <= firstYear : yearsFrom + YEARS_SHOWN > lastYear;
    return (
      <View style={{ opacity: off ? 0.3 : 1 }}>
        <IconButton
          plain
          icon={by < 0 ? "chevron-left" : "chevron-right"}
          label={yearsFrom === null ? t(by < 0 ? "dates.previousYear" : "dates.nextYear") : yearsLabel(yearsFrom + by * YEARS_SHOWN)}
          onPress={off ? undefined : () => (yearsFrom === null ? setYear(year + by) : setYearsFrom(yearsFrom + by * YEARS_SHOWN))}
        />
      </View>
    );
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable onPress={onClose} accessibilityLabel={t("common.close")} style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: "center", padding: spacing.lg }}>
        {/* A tap inside, between the months, doesn't close it. */}
        <Pressable
          onPress={() => {}}
          accessibilityLabel={t("dates.pickMonth")}
          style={{ width: "100%", maxWidth: DIALOG_WIDTH, alignSelf: "center", backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            {arrow(-1)}
            <Pressable
              // The chosen year stands in the second row, so earlier and later ones are both in view.
              onPress={() => setYearsFrom(yearsFrom === null ? year - 5 : null)}
              accessibilityRole="button"
              accessibilityLabel={title}
              aria-expanded={yearsFrom !== null}
              style={(state) => ({ flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: isHot(state) ? colors.selected : "transparent" })}
            >
              <AppText variant="title">{title}</AppText>
              <MaterialCommunityIcons name={yearsFrom === null ? "chevron-down" : "chevron-up"} size={22} color={colors.textSecondary} />
            </Pressable>
            {arrow(1)}
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {cells.map((cell) => (
              <View key={cell.key} style={{ width: `${100 / 3}%`, padding: 3 }}>
                <Pressable
                  onPress={cell.onPress}
                  disabled={cell.off}
                  accessibilityRole="button"
                  accessibilityState={{ selected: cell.chosen, disabled: cell.off }}
                  style={(state) => ({
                    height: 52,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: radius.md,
                    backgroundColor: cell.chosen ? colors.accent : isHot(state) && !cell.off ? colors.selected : "transparent",
                    borderWidth: cell.now && !cell.chosen ? 1.5 : 0,
                    borderColor: colors.text,
                    opacity: cell.off ? 0.3 : 1,
                  })}
                >
                  <AppText numberOfLines={1} color={cell.chosen ? colors.onAccent : colors.text}>
                    {cell.text}
                  </AppText>
                </Pressable>
              </View>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
