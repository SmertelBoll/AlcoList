import { useState } from "react";
import { Pressable, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useDrinks } from "@/data/drinks";
import { removeEntity, reportWriteError, saveEntity } from "@/data/store";
import { LEVELS, type Entry, type Level } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { formatDayTitle } from "@/utils/dates";
import { newId } from "@/utils/id";
import { currencySymbol, parseDecimal } from "@/utils/money";
import { useCurrencyOptions, usePinnedCurrencies } from "@/utils/currency";
import { useDialog } from "../AppDialog";
import { AppText } from "../AppText";
import { Button } from "../Button";
import { CalendarModal } from "../CalendarModal";
import { DrinkIcon } from "../DrinkIcon";
import { SelectModal } from "../SelectField";
import { useToast } from "../Toast";
import { BottomSheet } from "./BottomSheet";
import { Field, UnitChip } from "./Field";

const NOTE_MAX = 500;
const VOLUME_MAX = 20000;
const TILE = 72;

// Numbers stay as typed until saved.
export type EntryDraft = {
  // The entry being edited; null for a new one.
  base: Entry | null;
  drinkId: string;
  level: Level;
  volume: string;
  abv: string;
  price: string;
  currency: string;
  date: string;
  note: string;
  // What was entered by hand, or saved before: another drink doesn't replace it.
  own: Partial<Pick<EntryDraft, "level" | "volume" | "abv">>;
};

// One drink: how full its glass is, which drink, how much, how strong, what it cost, the day and a note of its own.
export function EntrySheet({
  draft,
  onChange,
  onPickDrink,
  onBack,
  onClose,
  onDone,
}: {
  draft: EntryDraft;
  onChange: (patch: Partial<EntryDraft>) => void;
  onPickDrink: () => void;
  onBack?: () => void;
  onClose: () => void;
  onDone: (date: string) => void;
}) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const dialog = useDialog();
  const toast = useToast();
  const drink = useDrinks().get(draft.drinkId);
  const currencies = useCurrencyOptions();
  const pinned = usePinnedCurrencies();
  const [open, setOpen] = useState<"level" | "currency" | "date" | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const volume = parseDecimal(draft.volume, 0);
  const abv = draft.abv.trim() ? parseDecimal(draft.abv, 1) : null;
  const price = draft.price.trim() ? parseDecimal(draft.price, 2) : 0;
  const volumeError = volume === null || volume < 1 || volume > VOLUME_MAX;
  const abvError = Boolean(draft.abv.trim()) && (abv === null || abv > 100);
  const priceError = price === null || price > 1e9;

  const save = () => {
    setSubmitted(true);
    const problem = volumeError ? "entry.volumeInvalid" : abvError ? "entry.abvInvalid" : priceError ? "amount.invalid" : null;
    if (problem) {
      toast.show(t(problem), { kind: "error" });
      return;
    }
    const entry: Entry = {
      ...draft.base,
      id: draft.base?.id ?? newId(),
      clientCreatedAt: draft.base?.clientCreatedAt ?? new Date().toISOString(),
      drinkId: draft.drinkId,
      level: draft.level,
      volume: volume!,
      abv,
      price: Math.round(price! * 100),
      currency: draft.currency,
      date: draft.date,
      note: draft.note.trim(),
    };
    saveEntity("entries", entry).catch(reportWriteError);
    onDone(entry.date);
  };

  const remove = async () => {
    const ok = await dialog.confirm({ title: t("entry.deleteTitle"), confirmText: t("common.delete"), destructive: true });
    if (!ok || !draft.base) return;
    removeEntity("entries", draft.base.id).catch(reportWriteError);
    onDone(draft.base.date);
  };

  const box = (pressed: boolean) => ({
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.selected,
    backgroundColor: pressed ? colors.selected : "transparent",
  });

  return (
    <BottomSheet
      title={t(draft.base ? "common.edit" : "common.add")}
      onBack={onBack}
      onClose={onClose}
      scrollKey="entry"
      footer={
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {draft.base && <Button title={t("common.delete")} variant="secondary" onPress={remove} />}
          <Button title={t("common.save")} onPress={save} style={{ flex: 1 }} />
        </View>
      }
    >
      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Pressable
            onPress={() => setOpen(open === "level" ? null : "level")}
            accessibilityRole="button"
            accessibilityLabel={`${t("entry.level")}: ${draft.level}/3`}
            style={({ pressed }) => [box(pressed), { width: TILE, height: TILE, alignItems: "center", justifyContent: "center" }]}
          >
            <DrinkIcon look={drink.look} level={draft.level} size={52} />
          </Pressable>
          <Pressable
            onPress={onPickDrink}
            accessibilityRole="button"
            accessibilityLabel={`${t("drinks.choose")}: ${drink.name}`}
            style={({ pressed }) => [box(pressed), { flex: 1, height: TILE, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md, gap: spacing.sm }]}
          >
            <AppText variant="heading" numberOfLines={2} style={{ flex: 1 }}>
              {drink.name}
            </AppText>
            <MaterialCommunityIcons name="chevron-down" size={24} color={colors.textSecondary} />
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Field
            label={t("entry.volume")}
            value={draft.volume}
            onChangeText={(value) => onChange({ volume: value })}
            error={submitted && volumeError}
            keyboardType="number-pad"
            maxLength={5}
            selectTextOnFocus
            trailing={<UnitChip text={t("entry.ml")} />}
          />
          <Field
            label={t("entry.abv")}
            value={draft.abv}
            onChangeText={(value) => onChange({ abv: value })}
            error={submitted && abvError}
            keyboardType="decimal-pad"
            maxLength={5}
            selectTextOnFocus
          />
        </View>

        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Field
            label={t("entry.price")}
            value={draft.price}
            onChangeText={(value) => onChange({ price: value })}
            error={submitted && priceError}
            keyboardType="decimal-pad"
            maxLength={12}
            trailing={
              <Pressable onPress={() => setOpen("currency")} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${t("onboarding.currency")}: ${draft.currency}`}>
                <UnitChip text={currencySymbol(draft.currency)} />
              </Pressable>
            }
          />
          <Pressable
            onPress={() => setOpen("date")}
            accessibilityRole="button"
            accessibilityHint={t("dates.pick")}
            style={({ pressed }) => [box(pressed), { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.sm }]}
          >
            <AppText numberOfLines={1} adjustsFontSizeToFit>
              {formatDayTitle(draft.date, lang)}
            </AppText>
          </Pressable>
        </View>

        <View style={{ flexDirection: "row" }}>
          <Field label={t("entry.note")} value={draft.note} onChangeText={(note) => onChange({ note })} maxLength={NOTE_MAX} />
        </View>

        {/* The list of levels hangs under the glass, over the fields. A tap anywhere else in the form closes it. */}
        {open === "level" && (
          <>
            <Pressable onPress={() => setOpen(null)} accessibilityLabel={t("common.close")} style={{ position: "absolute", top: TILE, left: 0, right: 0, bottom: 0 }} />
            <View
              accessibilityRole="radiogroup"
              style={{
                position: "absolute",
                top: TILE + spacing.xs,
                left: 0,
                flexDirection: "row",
                padding: spacing.xs,
                gap: spacing.xs,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: colors.selected,
                backgroundColor: colors.background,
                elevation: 6,
              }}
            >
              {LEVELS.map((level) => (
                <Pressable
                  key={level}
                  onPress={() => {
                    onChange({ level });
                    setOpen(null);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: level === draft.level }}
                  accessibilityLabel={`${level}/3`}
                  style={({ pressed }) => ({
                    padding: spacing.sm,
                    borderRadius: 10,
                    backgroundColor: pressed || level === draft.level ? colors.selected : "transparent",
                  })}
                >
                  <DrinkIcon look={drink.look} level={level} size={56} />
                </Pressable>
              ))}
            </View>
          </>
        )}
      </View>

      {open === "date" && <CalendarModal value={draft.date} onClose={() => setOpen(null)} onChange={(date) => onChange({ date })} />}
      {open === "currency" && (
        <SelectModal
          title={t("onboarding.chooseCurrency")}
          searchLabel={t("onboarding.searchCurrency")}
          value={draft.currency}
          options={currencies}
          pinned={pinned}
          onChange={(currency) => onChange({ currency })}
          onClose={() => setOpen(null)}
        />
      )}
    </BottomSheet>
  );
}
