import { ActivityIndicator, Pressable } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useSyncState } from "@/data/hooks";
import { requestSync } from "@/data/sync";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { dateFormatter } from "@/utils/intl";
import { AppText } from "./AppText";

const formatTime = (iso: string, lang: string) => {
  const date = new Date(iso);
  try {
    return dateFormatter(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
  } catch {
    return date.toLocaleString();
  }
};

// Spec 4.1: "Synced / N waiting / Sync error" at the bottom of the profile. Tapping it syncs now.
export function SyncIndicator() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { status, pending, lastSyncedAt, errorCode } = useSyncState();

  let icon: keyof typeof MaterialCommunityIcons.glyphMap = "sync";
  let color = colors.textSecondary;
  let text: string;
  if (status === "syncing") {
    text = t("sync.syncing");
  } else if (status === "error") {
    icon = "sync-alert";
    color = colors.danger;
    text = t(errorCode === "common.timeout" ? "sync.slow" : "sync.error");
  } else if (status === "offline") {
    icon = "cloud-off-outline";
    text = pending ? t("sync.pending", { count: pending }) : t("sync.offline");
  } else if (pending) {
    icon = "cloud-upload-outline";
    text = t("sync.pending", { count: pending });
  } else {
    text = lastSyncedAt ? t("sync.synced", { time: formatTime(lastSyncedAt, lang) }) : t("sync.never");
  }

  return (
    <Pressable
      onPress={() => requestSync()}
      accessibilityRole="button"
      accessibilityHint={t("sync.retry")}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
    >
      {status === "syncing" ? (
        <ActivityIndicator size="small" color={colors.textSecondary} />
      ) : (
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      )}
      <AppText variant="caption" color={color} style={{ flex: 1 }}>
        {text}
      </AppText>
    </Pressable>
  );
}
