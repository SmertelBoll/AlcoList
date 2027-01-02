import { useState } from "react";
import { Pressable, View } from "react-native";
import { ApiError, api } from "@/api/client";
import type { User } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { cleanHandle, HANDLE_MAX, HANDLE_MIN } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { formatDayTitle, toLocalDate } from "@/utils/dates";
import { shareText } from "@/utils/share";
import { useDialog } from "./AppDialog";
import { AppText } from "./AppText";
import { IconButton } from "./IconButton";
import { useToast } from "./Toast";

type Info = { handle: string; kept: { handle: string; until: string }[]; changesLeft: number };

// The user's own handle: to give to a friend, and to change.
export function HandleCard() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user, acceptUser } = useAuth();
  const dialog = useDialog();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const handle = user?.handle;

  const fail = (error: unknown) => toast.show(t(error instanceof ApiError ? error.code : "common.serverError"), { kind: "error" });

  const share = async () => {
    try {
      if (await shareText(`@${handle}`)) toast.show(t("handle.copied"));
    } catch {
      // Closed without choosing where to send it.
    }
  };

  const save = async (next: string) => {
    const { user: saved } = await api.put<Info & { user: User }>("/me/handle", { handle: next });
    acceptUser(saved);
    toast.show(t("handle.saved"));
  };

  const edit = async () => {
    setBusy(true);
    try {
      const info = await api.get<Info>("/me/handle");
      if (info.kept.length) {
        const choice = await dialog.choose({
          title: t("handle.change"),
          message: t("handle.hint"),
          options: [
            { value: "", label: t("handle.change") },
            ...info.kept.map((old) => ({ value: old.handle, label: t("handle.back", { handle: old.handle, date: formatDayTitle(toLocalDate(new Date(old.until)), lang) }) })),
          ],
        });
        if (choice === null) return;
        if (choice) return await save(choice);
      }
      const next = await dialog.prompt({
        title: t("handle.change"),
        label: t("handle.mine"),
        initial: info.handle,
        maxLength: HANDLE_MAX,
        hint: t("handle.hint"),
        clean: cleanHandle,
        confirmText: t("common.save"),
        validate: (value) => (value.length < HANDLE_MIN ? t("handle.short", { count: HANDLE_MIN }) : null),
      });
      if (next && next !== info.handle) await save(next);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
      <Pressable onPress={share} disabled={!handle} accessibilityRole="button" accessibilityLabel={`${t("handle.share")}: ${handle ?? ""}`} style={{ flex: 1 }}>
        <AppText variant="caption" secondary>
          {t("handle.mine")}
        </AppText>
        <AppText variant="heading" numberOfLines={1}>
          {handle ? `@${handle}` : "…"}
        </AppText>
      </Pressable>
      {handle ? <IconButton icon="content-copy" label={t("handle.share")} onPress={share} /> : null}
      <IconButton icon="pencil-outline" label={t("handle.change")} onPress={edit} loading={busy} />
    </View>
  );
}
