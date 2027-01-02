import { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, View } from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { MENU, type MenuRoute } from "@/constants/menu";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { paintEdge } from "@/utils/page";
import { AppText } from "./AppText";

// The main screens; the rest are in the side menu only.
const MAIN: MenuRoute[] = ["stats", "index", "profile"];
const ITEMS = MAIN.map((route) => MENU.find((item) => item.route === route)!);

const useKeyboardOpen = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const shown = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
};

// At the bottom of the top-level screens on a phone.
export function BottomMenu() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const typing = useKeyboardOpen();

  // The phone's own bar under the menu takes the menu's colour where the browser lets it.
  const onTop = MENU.some(({ href }) => href === path);
  useEffect(() => {
    paintEdge(onTop ? colors.surface : null);
    return () => paintEdge(null);
  }, [onTop, colors.surface]);

  if (typing) return null;
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", height: 62 + insets.bottom, paddingBottom: insets.bottom, backgroundColor: colors.surface }}>
      {ITEMS.map(({ href, label, icon }) => {
        const active = path === href;
        const color = active ? colors.mark : colors.textSecondary;
        return (
          <Pressable
            key={href}
            onPress={() => router.navigate(href)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t(label)}
            style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 2 }}
          >
            <MaterialCommunityIcons name={icon} size={26} color={color} />
            <AppText variant="label" allowFontScaling={false} numberOfLines={1} color={color} style={{ fontSize: 12 }}>
              {t(label)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
