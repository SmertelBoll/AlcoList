import { useCallback, useState, type ComponentProps, type ReactNode } from "react";
import { RefreshControl, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useFocusEffect } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { loadSocial, useSocial } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { COLUMN_WIDTH, radius, spacing } from "@/theme/tokens";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { usePagePadding, useWide } from "@/utils/useWide";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { ScreenHeader } from "./ScreenHeader";
import { Skeleton } from "./Skeleton";

// Friends and battles: asked for anew each time the screen is opened or pulled down, shown from the device meanwhile.
export function SocialPage({ title, right, action, children }: { title: string; right?: ReactNode; action?: ComponentProps<typeof Button>; children: ReactNode }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { loaded, error } = useSocial();
  const padding = usePagePadding();
  const wide = useWide();
  const [refreshing, setRefreshing] = useState(false);
  useFocusEffect(useCallback(() => void loadSocial(), []));
  const refresh = async () => {
    setRefreshing(true);
    await loadSocial();
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={title} left="menu" right={right} action={action} />
      {loaded ? (
        <KeyboardAwareScrollView
          bottomOffset={KEYBOARD_GAP}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.accent]} tintColor={colors.accent} />}
          contentContainerStyle={{ width: "100%", maxWidth: COLUMN_WIDTH + padding * 2, padding, paddingTop: wide ? spacing.sm : padding, gap: spacing.lg }}
        >
          {error && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: 12, borderRadius: radius.md, backgroundColor: colors.tonal }}>
              <MaterialCommunityIcons name="wifi-off" size={20} color={colors.text} />
              <AppText variant="caption" style={{ flex: 1 }}>
                {t("social.stale")}
              </AppText>
            </View>
          )}
          {children}
        </KeyboardAwareScrollView>
      ) : error ? (
        <View style={{ alignItems: "center", gap: spacing.md, padding: spacing.xl }}>
          <MaterialCommunityIcons name="wifi-off" size={48} color={colors.textSecondary} />
          <AppText secondary style={{ textAlign: "center" }}>
            {t(error)}
          </AppText>
          <Button title={t("social.retry")} icon="refresh" variant="secondary" onPress={refresh} loading={refreshing} />
        </View>
      ) : (
        <Skeleton shape="list" />
      )}
    </View>
  );
}
