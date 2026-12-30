import { useEffect, type ReactNode } from "react";
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { useBackLayer } from "@/utils/backLayer";
import { useWide, WINDOW_WIDTH } from "@/utils/useWide";
import { AppText } from "../AppText";

const SLIDE_MS = 240;
// On a laptop the shade covers the whole window, not only the app's column.
const SCRIM = [StyleSheet.absoluteFill, Platform.OS === "web" && ({ position: "fixed" } as unknown as ViewStyle)];

// The window that slides up over the calendar: as tall as what's in it, never the whole screen. It is part of the
// screen, not a system modal, so it can follow the keyboard and change what it shows without closing. On a computer it is a
// window in the middle.
export function BottomSheet({
  title,
  onClose,
  onBack,
  scrollKey,
  footer,
  children,
}: {
  title: string;
  onClose: () => void;
  // A step inside the window: an arrow on the left, and the phone's Back button goes there too.
  onBack?: () => void;
  // Another step starts scrolled to its top.
  scrollKey: string;
  // Stays in view under the scrolling part.
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const { height: keyboard } = useReanimatedKeyboardAnimation();
  const lift = useAnimatedStyle(() => ({ paddingBottom: Math.abs(keyboard.get()) }));
  // Above the keyboard the room for the navigation bar isn't needed.
  const bottom = insets.bottom + spacing.md;
  const bottomSpace = useAnimatedStyle(() => ({ height: Math.max(spacing.md, bottom - Math.abs(keyboard.get())) }));

  useBackLayer(onBack ?? onClose);
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      (onBack ?? onClose)();
      return true;
    });
    return () => subscription.remove();
  }, [onBack, onClose]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View entering={FadeIn.duration(SLIDE_MS)} exiting={FadeOut.duration(SLIDE_MS)} style={SCRIM}>
        <Pressable onPress={onClose} accessibilityLabel={t("common.close")} style={{ flex: 1, backgroundColor: colors.scrim }} />
      </Animated.View>
      <Animated.View
        pointerEvents="box-none"
        style={[StyleSheet.absoluteFill, wide ? { alignItems: "center", justifyContent: "center", padding: spacing.lg } : { justifyContent: "flex-end", paddingTop: insets.top + spacing.xl }, lift]}
      >
        <Animated.View
          entering={(wide ? FadeIn : SlideInDown).duration(SLIDE_MS)}
          exiting={(wide ? FadeOut : SlideOutDown).duration(SLIDE_MS)}
          accessibilityViewIsModal
          style={[
            { flexShrink: 1, backgroundColor: colors.surface, overflow: "hidden" },
            wide ? { width: "100%", maxWidth: WINDOW_WIDTH, borderRadius: radius.lg } : { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
          ]}
        >
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
            <View style={{ width: 40 }}>
              {onBack && <RoundButton icon="arrow-left" label={t("common.back")} onPress={onBack} />}
            </View>
            <AppText variant="title" numberOfLines={1} accessibilityRole="header" style={{ flex: 1, textAlign: "center" }}>
              {title}
            </AppText>
            <RoundButton icon="close" label={t("common.close")} onPress={onClose} />
          </View>
          <ScrollView
            key={scrollKey}
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.md }}
          >
            {children}
          </ScrollView>
          {footer && <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md }}>{footer}</View>}
          <Animated.View style={bottomSpace} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function RoundButton({ icon, label, onPress }: { icon: "close" | "arrow-left"; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? colors.selected : colors.tonal,
      })}
    >
      <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}
