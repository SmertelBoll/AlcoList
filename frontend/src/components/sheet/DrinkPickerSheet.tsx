import { Pressable, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRankedDrinks } from "@/data/drinks";
import type { Drink } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { AppText } from "../AppText";
import { DrinkIcon } from "../DrinkIcon";
import { BottomSheet } from "./BottomSheet";

const CELL = { width: "25%", alignItems: "center", gap: spacing.xs, paddingVertical: spacing.sm, paddingHorizontal: 2, borderRadius: radius.md } as const;

// Every drink, the ones drunk lately and often first; the last cell adds an own one.
export function DrinkPickerSheet({
  selected,
  onPick,
  onOwn,
  onBack,
  onClose,
}: {
  selected: string | null;
  onPick: (drinkId: string) => void;
  onOwn: (drink: Drink | null) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const drinks = useRankedDrinks();

  return (
    <BottomSheet title={t("drinks.choose")} onBack={onBack} onClose={onClose} scrollKey="pick">
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {drinks.map((drink) => (
          <Pressable
            key={drink.id}
            onPress={() => onPick(drink.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: drink.id === selected }}
            accessibilityLabel={drink.name}
            style={({ pressed }) => [CELL, { backgroundColor: pressed || drink.id === selected ? colors.selected : "transparent" }]}
          >
            <DrinkIcon look={drink.look} level={2} size={54} />
            <AppText variant="caption" numberOfLines={2} style={{ textAlign: "center" }}>
              {drink.name}
            </AppText>
            {drink.own && (
              <Pressable
                onPress={() => onOwn(drink.own)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`${t("common.edit")}: ${drink.name}`}
                style={{ position: "absolute", top: 2, right: 2, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.tonal }}
              >
                <MaterialCommunityIcons name="pencil" size={16} color={colors.text} />
              </Pressable>
            )}
          </Pressable>
        ))}
        <Pressable
          onPress={() => onOwn(null)}
          accessibilityRole="button"
          accessibilityLabel={t("drinks.new")}
          style={({ pressed }) => [CELL, { backgroundColor: pressed ? colors.selected : "transparent" }]}
        >
          <View style={{ width: 46, height: 54, borderRadius: radius.md, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.textSecondary, alignItems: "center", justifyContent: "center" }}>
            <MaterialCommunityIcons name="plus" size={26} color={colors.text} />
          </View>
          <AppText variant="caption" numberOfLines={2} style={{ textAlign: "center" }}>
            {t("drinks.new")}
          </AppText>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
