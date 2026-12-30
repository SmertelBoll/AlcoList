import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { IconName } from "@/constants/appearance";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { paintEdge } from "@/utils/page";
import { useWide } from "@/utils/useWide";

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: "stats", title: "nav.stats", icon: "chart-bar" },
  { name: "index", title: "nav.calendar", icon: "calendar-month" },
  { name: "profile", title: "nav.profile", icon: "account" },
];

// The calendar is in the middle, but the app opens on it and Back returns to it.
export const unstable_settings = { anchor: "index" };

const BAR_HEIGHT = 62;

// Statistics, the calendar (where the app opens) and the profile. Each screen draws its own header.
export default function TabsLayout() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  // The menu is at the side there.
  const wide = useWide();
  useFocusEffect(
    useCallback(() => {
      paintEdge(wide ? null : colors.surface);
      return () => paintEdge(null);
    }, [wide, colors.surface])
  );
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: { display: wide ? "none" : "flex", backgroundColor: colors.surface, borderTopWidth: 0, height: BAR_HEIGHT + insets.bottom, paddingTop: 6 },
        tabBarActiveTintColor: colors.mark,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
        tabBarHideOnKeyboard: true,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.title),
            tabBarIcon: ({ focused }) => <MaterialCommunityIcons name={tab.icon} size={26} color={focused ? colors.mark : colors.textSecondary} />,
          }}
        />
      ))}
    </Tabs>
  );
}
