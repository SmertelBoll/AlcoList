import { Pressable, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router, usePathname } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import type { IconName } from "@/constants/appearance";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { isHot, SIDEBAR_WIDTH } from "@/utils/useWide";
import { AppText } from "./AppText";
import { Avatar } from "./Avatar";
import { LogoText } from "./Logo";
import { SyncIndicator } from "./SyncIndicator";

type Href = "/" | "/stats" | "/profile";
const ITEMS: { href: Href; label: string; icon: IconName }[] = [
  { href: "/", label: "nav.calendar", icon: "calendar-month" },
  { href: "/stats", label: "nav.stats", icon: "chart-bar" },
  { href: "/profile", label: "nav.profile", icon: "account" },
];

// The menu on a computer, in place of the bar at the bottom: always there, next to every screen.
export function Sidebar() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const path = usePathname();
  // Password and sessions are opened from the profile.
  const current = path === "/" || path === "/stats" ? path : "/profile";
  // First closes what may be open on top: dismissTo() alone doesn't change the tab under it.
  const go = (href: Href) => {
    if (router.canDismiss()) router.dismissAll();
    router.navigate(href);
  };

  return (
    <View style={{ width: SIDEBAR_WIDTH, backgroundColor: colors.surface }}>
      <View style={{ alignItems: "flex-start", padding: spacing.lg }}>
        <LogoText size={26} />
      </View>

      <View accessibilityRole="menu" style={{ flex: 1, gap: spacing.xs, paddingHorizontal: spacing.sm }}>
        {ITEMS.map((item) => {
          const active = item.href === current;
          const color = active ? colors.onAccent : colors.text;
          return (
            <Pressable
              key={item.href}
              onPress={() => go(item.href)}
              accessibilityRole="menuitem"
              accessibilityLabel={t(item.label)}
              aria-current={active ? "page" : undefined}
              style={(state) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radius.md,
                backgroundColor: active ? colors.accent : isHot(state) ? colors.selected : "transparent",
              })}
            >
              <MaterialCommunityIcons name={item.icon} size={24} color={color} />
              <AppText color={color}>{t(item.label)}</AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: spacing.xs, padding: spacing.sm, borderTopWidth: 1, borderTopColor: colors.tonal }}>
        <Pressable
          onPress={() => go("/profile")}
          accessibilityRole="button"
          accessibilityLabel={user?.name}
          style={(state) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: spacing.sm, borderRadius: radius.md, backgroundColor: isHot(state) ? colors.selected : "transparent" })}
        >
          <Avatar icon={user?.avatar.icon ?? "account"} color={user?.avatar.color ?? colors.accent} size={44} />
          <View style={{ flex: 1 }}>
            <AppText variant="label" numberOfLines={1}>
              {user?.name}
            </AppText>
            <AppText variant="caption" secondary numberOfLines={1}>
              {user?.email}
            </AppText>
          </View>
        </Pressable>
        <SyncIndicator />
      </View>
    </View>
  );
}
