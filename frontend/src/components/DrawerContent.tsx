import type { ComponentRef, ReactNode, RefObject } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router, usePathname } from "expo-router";
import { DrawerContentScrollView, useDrawerStatus, type DrawerContentComponentProps } from "expo-router/drawer";
import { useAuth } from "@/auth/AuthProvider";
import { MENU, menuRouteOf, type MenuRoute } from "@/constants/menu";
import { useWaiting } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { useBackLayer } from "@/utils/backLayer";
import { useMenuSwipe } from "@/utils/useMenuSwipe";
import { isHot, SIDEBAR_WIDTH } from "@/utils/useWide";
import { AppText } from "./AppText";
import { Avatar } from "./Avatar";
import { Badge } from "./Badge";
import { LogoText } from "./Logo";
import { SyncIndicator } from "./SyncIndicator";

// Slides out over the screen on a phone: by the button or by a swipe over `swipeArea`.
export function DrawerContent({ state, navigation, swipeArea }: DrawerContentComponentProps & { swipeArea: RefObject<ComponentRef<typeof View> | null> }) {
  const open = useDrawerStatus() === "open";
  useBackLayer(navigation.closeDrawer, open);
  useMenuSwipe(swipeArea, open, navigation.openDrawer, navigation.closeDrawer);
  const go = (route: MenuRoute) => {
    navigation.navigate(route);
    navigation.closeDrawer();
  };
  return <SideMenu current={state.routes[state.index]?.name} go={go} />;
}

// Always there on a computer, next to every screen.
export function Sidebar() {
  const current = menuRouteOf(usePathname());
  // First closes what may be open on top: navigate() alone doesn't change the screen under it.
  const go = (route: MenuRoute) => {
    if (router.canDismiss()) router.dismissAll();
    router.navigate(MENU.find((item) => item.route === route)!.href);
  };
  return (
    <View style={{ width: SIDEBAR_WIDTH }}>
      <SideMenu
        current={current}
        go={go}
        top={
          <View style={{ alignItems: "flex-start", padding: spacing.lg, paddingBottom: 0 }}>
            <LogoText size={26} />
          </View>
        }
      />
    </View>
  );
}

function SideMenu({ current, go, top }: { current: string | undefined; go: (route: MenuRoute) => void; top?: ReactNode }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const waiting = useWaiting();

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      {top}
      <Pressable
        onPress={() => go("profile")}
        accessibilityRole="button"
        accessibilityLabel={t("nav.profile")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: spacing.lg,
          paddingHorizontal: spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: colors.selected,
        }}
      >
        <Avatar icon={user?.avatar.icon} color={user?.avatar.color} size={56} />
        <View style={{ flex: 1 }}>
          <AppText variant="heading" numberOfLines={1}>
            {user?.name}
          </AppText>
          <AppText variant="caption" secondary numberOfLines={1}>
            {user?.handle ? `@${user.handle}` : user?.email}
          </AppText>
        </View>
      </Pressable>

      <DrawerContentScrollView contentContainerStyle={{ paddingTop: spacing.sm }}>
        {MENU.map((item) => {
          const active = item.route === current;
          const color = active ? colors.onAccent : colors.text;
          const count = item.route === "friends" ? waiting.friends : item.route === "contests" ? waiting.contests : 0;
          return (
            <Pressable
              key={item.route}
              onPress={() => go(item.route)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={(state) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
                padding: spacing.md,
                marginHorizontal: spacing.sm,
                borderRadius: radius.md,
                backgroundColor: active ? colors.accent : isHot(state) ? colors.selected : "transparent",
              })}
            >
              <MaterialCommunityIcons name={item.icon} size={24} color={color} />
              <AppText color={color} style={{ flex: 1 }}>
                {t(item.label)}
              </AppText>
              <Badge count={count} />
            </Pressable>
          );
        })}
      </DrawerContentScrollView>

      <View style={{ borderTopWidth: 1, borderTopColor: colors.selected }}>
        <SyncIndicator />
      </View>
    </View>
  );
}
