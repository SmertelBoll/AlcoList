import { useCallback, type ComponentProps, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { paintTop } from "@/utils/page";
import { isHot, useWide } from "@/utils/useWide";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { MenuButton } from "./MenuButton";

type Props = {
  title?: string;
  // Makes the title a button, with a small arrow beside it.
  onTitle?: { label: string; onPress: () => void };
  // Replaces the title, e.g. Home's account selector.
  center?: ReactNode;
  // "back" leaves the screen (nested screens); "menu" opens the side menu (top-level screens).
  left?: "menu" | "back" | "none";
  // Where "back" goes when there is nothing behind the screen.
  home?: "/profile" | "/friends" | "/contests";
  // Replaces the default back action, e.g. to ask "leave without saving?" first.
  onBack?: () => void;
  right?: ReactNode;
  // The screen's main button. Here on a computer only: a phone has it at the bottom, BottomActionButton.
  action?: ComponentProps<typeof Button>;
  // Extra rows under the title row, e.g. the Expenses / Income switch.
  children?: ReactNode;
};

// With a centered block (Transactions, Home) both sides get this same width, so the block sits in the middle of the
// screen even with one button on the left and two on the right. Fits two header icons.
const SIDE = 80;

// One header for every screen (spec 2.9): rounded bottom corners, safe-area aware.
export function ScreenHeader({ title, onTitle, center, left: button = "back", home = "/profile", onBack, right, action, children }: Props) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  const wide = useWide();
  // The menu is always open there.
  const left = wide && button === "menu" ? "none" : button;
  // On a computer the header is part of the page, not a bar over it.
  const background = wide ? colors.background : colors.surface;

  const titleSize = wide && { fontSize: 28, lineHeight: 36 };

  useFocusEffect(useCallback(() => paintTop(background), [background]));

  const onLeft = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    // A nested screen opened by its address has nothing behind it.
    else router.replace(home);
  };

  return (
    <View
      style={{
        backgroundColor: background,
        paddingTop: insets.top + (wide ? spacing.md : spacing.sm),
        paddingBottom: spacing.sm,
        borderBottomLeftRadius: radius.lg,
        borderBottomRightRadius: radius.lg,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 48, paddingHorizontal: wide ? spacing.md : spacing.sm }}>
        <View style={center ? { width: SIDE, flexDirection: "row" } : undefined}>
        {left === "menu" && <MenuButton />}
        {left === "back" && (
          <Pressable
            onPress={onLeft}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
            style={{ padding: spacing.sm }}
          >
            <MaterialCommunityIcons name="arrow-left" size={26} color={colors.text} />
          </Pressable>
        )}
        </View>
        {center ? (
          <View style={{ flex: 1, alignItems: "center" }}>{center}</View>
        ) : onTitle ? (
          <View style={{ flex: 1, flexDirection: "row" }}>
            <Pressable
              onPress={onTitle.onPress}
              accessibilityRole="button"
              accessibilityLabel={`${title}. ${onTitle.label}`}
              style={(state) => ({ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: isHot(state) ? colors.selected : "transparent" })}
            >
              <AppText variant="title" accessibilityRole="header" numberOfLines={1} style={[{ flexShrink: 1 }, titleSize]}>
                {title}
              </AppText>
              <MaterialCommunityIcons name="chevron-down" size={24} color={colors.textSecondary} />
            </Pressable>
          </View>
        ) : (
          <AppText variant="title" numberOfLines={1} style={[{ flex: 1, marginHorizontal: spacing.sm }, titleSize]}>
            {title}
          </AppText>
        )}
        {center ? <View style={{ width: SIDE, flexDirection: "row", justifyContent: "flex-end" }}>{right}</View> : right}
        {wide && action && <Button {...action} style={{ marginHorizontal: spacing.sm }} />}
      </View>
      {children}
    </View>
  );
}
