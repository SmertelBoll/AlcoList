import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { GLASS_KEYS } from "@/constants/glasses";
import { DRINK_NAME_MAX, lookOf, removeDrink, saveDrink } from "@/data/drinks";
import { addPhoto } from "@/data/photos";
import { reportWriteError } from "@/data/store";
import type { Drink, IconKind } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { newId } from "@/utils/id";
import { usePickImage } from "@/utils/usePickImage";
import { useDialog } from "../AppDialog";
import { AppText } from "../AppText";
import { Button } from "../Button";
import { ColorPicker } from "../ColorPicker";
import { DrinkIcon } from "../DrinkIcon";
import { SegmentedSwitch } from "../SegmentedSwitch";
import { TextField } from "../TextField";
import { useToast } from "../Toast";
import { BottomSheet } from "./BottomSheet";

const KINDS: IconKind[] = ["glass", "emoji", "photo"];
const EMOJI = ["🍺", "🍻", "🍷", "🥂", "🍾", "🍸", "🍹", "🥃", "🍶", "🧉", "🥤", "🧋", "☕", "🍵", "🍯", "🍒", "🍓", "🍋", "🍏", "🍇", "🥥", "🌶️", "🔥", "🧊"];
const EMOJI_PATTERN = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

// The last emoji of what was typed: one emoji can be several characters long (skin tones, flags, joined ones).
const lastEmoji = (text: string) => {
  const parts =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((part) => part.segment)
      : (text.match(/\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]*(?:\u200D\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]*)*/gu) ?? []);
  return parts.filter((part) => EMOJI_PATTERN.test(part)).at(-1) ?? "";
};

// An own drink: a name and an icon, which is a glass from the list with any colour of liquid, an emoji or a picture.
export function OwnDrinkSheet({
  drink,
  onBack,
  onClose,
  onSaved,
  onRemoved,
}: {
  drink: Drink | null;
  onBack?: () => void;
  onClose: () => void;
  onSaved: (drinkId: string) => void;
  onRemoved: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const toast = useToast();
  const dialog = useDialog();
  const pickImage = usePickImage();

  const [name, setName] = useState(drink?.name ?? "");
  const [kind, setKind] = useState<IconKind>(drink?.iconKind ?? "glass");
  const [glass, setGlass] = useState(drink?.iconKind === "glass" ? drink.icon : "highball");
  const [color, setColor] = useState(drink?.color ?? "#EC407A");
  const [emoji, setEmoji] = useState(drink?.iconKind === "emoji" ? drink.icon : EMOJI[0]);
  const [photoId, setPhotoId] = useState(drink?.photoId ?? null);
  const [submitted, setSubmitted] = useState(false);

  const nameError = !name.trim();
  const iconError = kind === "emoji" ? !emoji : kind === "photo" ? !photoId : false;
  const fields = {
    iconKind: kind,
    icon: kind === "glass" ? glass : kind === "emoji" ? emoji : "",
    color: kind === "glass" ? color : null,
    photoId: kind === "photo" ? photoId : null,
  };

  const choosePhoto = async () => {
    try {
      const image = await pickImage(t("drinks.photo"));
      if (image) setPhotoId(await addPhoto(image));
    } catch (error) {
      console.warn("picture not added:", error);
      toast.show(t("photos.failed"), { kind: "error" });
    }
  };

  const save = () => {
    setSubmitted(true);
    if (nameError || iconError) return;
    const next: Drink = { ...drink, id: drink?.id ?? newId(), name: name.trim(), hidden: false, ...fields };
    saveDrink(next).catch(reportWriteError);
    onSaved(next.id);
  };

  const remove = async () => {
    if (!drink) return;
    const ok = await dialog.confirm({
      title: t("drinks.deleteTitle"),
      message: t("drinks.deleteMessage"),
      confirmText: t("common.delete"),
      destructive: true,
    });
    if (!ok) return;
    removeDrink(drink).catch(reportWriteError);
    onRemoved();
  };

  return (
    <BottomSheet
      title={t(drink ? "common.edit" : "drinks.new")}
      onBack={onBack}
      onClose={onClose}
      scrollKey="own"
      footer={
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {drink && <Button title={t("common.delete")} variant="secondary" onPress={remove} />}
          <Button title={t("common.save")} onPress={save} muted={nameError || iconError} style={{ flex: 1 }} />
        </View>
      }
    >
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.md }}>
        <View style={{ height: 76, width: 66, alignItems: "center", justifyContent: "center" }}>
          {iconError ? <AppText variant="display">?</AppText> : <DrinkIcon look={lookOf(fields)} size={72} />}
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label={t("drinks.name")}
            value={name}
            onChangeText={setName}
            maxLength={DRINK_NAME_MAX}
            error={submitted && nameError ? t("common.required") : undefined}
          />
        </View>
      </View>

      <SegmentedSwitch options={KINDS.map((value) => ({ value, label: t(`drinks.${value}`) }))} value={kind} onChange={setKind} />

      {kind === "glass" && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {GLASS_KEYS.map((key) => (
              <Pressable
                key={key}
                onPress={() => setGlass(key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: key === glass }}
                accessibilityLabel={key}
                style={{ padding: spacing.sm, borderRadius: radius.md, backgroundColor: key === glass ? colors.selected : "transparent" }}
              >
                <DrinkIcon look={{ kind: "glass", glass: key, color }} level={2} size={52} />
              </Pressable>
            ))}
          </ScrollView>
          <ColorPicker label={t("profile.color")} value={color} onChange={setColor} />
        </>
      )}

      {kind === "emoji" && (
        <>
          <TextField
            label={t("drinks.emojiHint")}
            value={emoji}
            onChangeText={(text) => setEmoji(lastEmoji(text))}
            error={submitted && iconError ? t("common.required") : undefined}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {EMOJI.map((item) => (
              <Pressable
                key={item}
                onPress={() => setEmoji(item)}
                accessibilityRole="radio"
                accessibilityState={{ selected: item === emoji }}
                accessibilityLabel={item}
                style={{ width: "12.5%", alignItems: "center", paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: item === emoji ? colors.selected : "transparent" }}
              >
                <AppText style={{ fontSize: 26, lineHeight: 34 }}>{item}</AppText>
              </Pressable>
            ))}
          </View>
        </>
      )}

      {kind === "photo" && (
        <View style={{ gap: spacing.xs }}>
          <Button title={t("photos.library")} icon="image-plus" variant="secondary" onPress={choosePhoto} />
          {submitted && iconError && (
            <AppText variant="caption" color={colors.danger}>
              {t("common.required")}
            </AppText>
          )}
        </View>
      )}
    </BottomSheet>
  );
}
