import { Pressable, View } from "react-native";
import { useNavigation } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useWaiting } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";

// Opens the side menu. A dot says that something in it waits for an answer.
export function MenuButton() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const navigation = useNavigation();
  const waiting = useWaiting();
  return (
    <Pressable
      onPress={() => navigation.dispatch({ type: "OPEN_DRAWER" })}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t("nav.openMenu")}
      style={{ padding: spacing.sm }}
    >
      <MaterialCommunityIcons name="menu" size={26} color={colors.text} />
      {waiting.friends + waiting.contests > 0 && (
        <View style={{ position: "absolute", top: 6, right: 6, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger }} />
      )}
    </Pressable>
  );
}
