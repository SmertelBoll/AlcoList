import { useEffect, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { useAuth } from "@/auth/AuthProvider";
import { saveDayNote, useDayNote, useDays, useDrinks, useRankedDrinks, useSoberDays } from "@/data/drinks";
import { reportWriteError } from "@/data/store";
import type { Entry } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fontSize, fonts, radius, spacing } from "@/theme/tokens";
import { soberUntil } from "@/data/stats";
import { formatDayTitle } from "@/utils/dates";
import { useToday } from "@/utils/useToday";
import { formatMoney } from "@/utils/money";
import { AppText } from "../AppText";
import { Button } from "../Button";
import { DrinkIcon } from "../DrinkIcon";
import { BottomSheet } from "./BottomSheet";
import { TogetherRow } from "./TogetherRow";

const NOTE_MAX = 1000;
const NOTE_SAVE_DELAY_MS = 600;
const NO_ENTRIES: Entry[] = [];

export function DaySheet({
  date,
  onClose,
  onAdd,
  onEdit,
}: {
  date: string;
  onClose: () => void;
  onAdd: (drinkId: string) => void;
  onEdit: (entry: Entry) => void;
}) {
  const { lang } = useI18n();
  return (
    <BottomSheet title={formatDayTitle(date, lang)} onClose={onClose} scrollKey={date}>
      <DayContent date={date} onAdd={onAdd} onEdit={onEdit} onSober={onClose} />
    </BottomSheet>
  );
}

// A day: what was drunk, the button to add a drink, the one for a day without any, and the day's note at the very bottom.
export function DayContent({ date, onAdd, onEdit, onSober }: { date: string; onAdd: (drinkId: string) => void; onEdit: (entry: Entry) => void; onSober?: () => void }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const today = useToday();
  const soberDays = useSoberDays();
  const drinks = useDrinks();
  const ranked = useRankedDrinks();
  const entries = useDays().get(date) ?? NO_ENTRIES;

  // Only while the calendar has just a number there: a day with an empty glass already counts as one without alcohol.
  const unknown = entries.length === 0 && date <= today && date > soberUntil(today) && !soberDays.has(date);
  const markSober = () => {
    if (!user) return;
    saveDayNote(user.id, date, { sober: true }).catch(reportWriteError);
    onSober?.();
  };

  return (
    <>
      {entries.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }}>
          {entries.map((entry) => {
            const drink = drinks.get(entry.drinkId);
            const volume = `${entry.volume} ${t("entry.ml")}`;
            const price = entry.price > 0 ? formatMoney(entry.price, entry.currency, lang) : null;
            return (
              <Pressable
                key={entry.id}
                onPress={() => onEdit(entry)}
                accessibilityRole="button"
                accessibilityLabel={[drink.name, volume, price].filter(Boolean).join(", ")}
                accessibilityHint={t("common.edit")}
                style={({ pressed }) => ({
                  width: "25%",
                  alignItems: "center",
                  gap: 2,
                  paddingVertical: spacing.sm,
                  borderRadius: radius.md,
                  backgroundColor: pressed ? colors.selected : "transparent",
                })}
              >
                <DrinkIcon look={drink.look} level={entry.level} size={64} />
                <AppText variant="label" numberOfLines={1} style={{ marginTop: spacing.xs }}>
                  {volume}
                </AppText>
                {price && (
                  <AppText variant="caption" secondary numberOfLines={1}>
                    {price}
                  </AppText>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
      <Button title={t("day.addDrink")} icon="plus" onPress={() => onAdd(ranked[0].id)} />
      {unknown && <Button title={t("day.sober")} variant="secondary" onPress={markSober} />}
      <TogetherRow date={date} drank={entries.length > 0} />
      <DayNoteInput key={date} date={date} />
    </>
  );
}

// Tap and type: there's no button. Saved a moment after the last letter, and when the window closes.
function DayNoteInput({ date }: { date: string }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const saved = useDayNote(date);
  // null until the user types: what other devices write shows up until then.
  const [text, setText] = useState<string | null>(null);
  const pending = useRef<{ text: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const userId = user?.id;

  useEffect(
    () => () => {
      if (!pending.current || !userId) return;
      clearTimeout(pending.current.timer);
      saveDayNote(userId, date, { text: pending.current.text.trim() }).catch(reportWriteError);
    },
    [userId, date]
  );

  const change = (next: string) => {
    setText(next);
    if (pending.current) clearTimeout(pending.current.timer);
    const timer = setTimeout(() => {
      pending.current = null;
      if (userId) saveDayNote(userId, date, { text: next.trim() }).catch(reportWriteError);
    }, NOTE_SAVE_DELAY_MS);
    pending.current = { text: next, timer };
  };

  return (
    <TextInput
      value={text ?? saved}
      onChangeText={change}
      placeholder={t("day.note")}
      placeholderTextColor={colors.textSecondary}
      accessibilityLabel={t("day.note")}
      multiline
      maxLength={NOTE_MAX}
      style={{
        minHeight: 44,
        maxHeight: 120,
        paddingVertical: spacing.sm,
        textAlign: "center",
        textAlignVertical: "center",
        color: colors.text,
        fontFamily: fonts.regular,
        fontSize: fontSize.body,
      }}
    />
  );
}
