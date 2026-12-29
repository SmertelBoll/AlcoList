import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Application from "expo-application";
import { ApiError, api } from "@/api/client";
import type { User, UserPatch } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { AVATAR_ICON_SECTIONS } from "@/constants/appearance";
import { lookOf } from "@/data/drinks";
import { useCollection } from "@/data/hooks";
import { deleteLocalPhotoFiles } from "@/data/photos";
import { setMeta, wipeLocal } from "@/data/store";
import { useI18n } from "@/i18n/I18nProvider";
import { useLanguageOptions } from "@/i18n/languages";
import { useTheme, type ThemeMode } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { useCurrencyOptions, usePinnedCurrencies } from "@/utils/currency";
import { weekdayNames } from "@/utils/dates";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { useDialog } from "@/components/AppDialog";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { whileBlocking } from "@/components/BlockingOverlay";
import { Button } from "@/components/Button";
import { ColorPicker } from "@/components/ColorPicker";
import { DrinkIcon } from "@/components/DrinkIcon";
import { IconButton } from "@/components/IconButton";
import { IconPicker } from "@/components/IconPicker";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { SelectField } from "@/components/SelectField";
import { SyncIndicator } from "@/components/SyncIndicator";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/Toast";
import { SettingsCard, SettingsLink } from "@/components/settings/SettingsCard";
import { useSheet } from "@/components/sheet/SheetProvider";

const THEMES: ThemeMode[] = ["system", "light", "dark"];
// Monday, Saturday, Sunday: the days weeks start on around the world.
const FIRST_DAYS = [1, 6, 0];
const DELETE_COUNTDOWN_S = 10;

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const toast = useToast();
  const dialog = useDialog();
  const { user, updateMe, acceptUser, signOut, deleteAccount } = useAuth();
  const { openOwnDrink } = useSheet();
  const ownDrinks = useCollection("drinks").filter((drink) => !drink.hidden);
  const languages = useLanguageOptions(user?.language);
  const currencies = useCurrencyOptions();
  const pinned = usePinnedCurrencies();
  // The profile being edited; null while it's only shown.
  const [draft, setDraft] = useState<{ name: string; icon: string; color: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Names of the days from Sunday on.
  const weekdays = useMemo(() => weekdayNames(lang, 0), [lang]);

  if (!user) return null;

  const showError = (error: unknown) => toast.show(t(error instanceof ApiError ? error.code : "common.serverError"), { kind: "error" });
  const save = (patch: UserPatch) => updateMe(patch).catch(showError);

  const saveProfile = () => {
    if (!draft?.name.trim()) return;
    updateMe({ name: draft.name.trim(), avatar: { icon: draft.icon, color: draft.color } })
      .then(() => toast.show(t("profile.saved")))
      .catch(showError);
    setDraft(null);
  };

  const logout = async () => {
    const ok = await dialog.confirm({ title: t("profile.logout"), message: t("profile.logoutConfirm"), confirmText: t("profile.logout") });
    if (ok) await signOut();
  };

  // Two steps for what can't be undone: a warning, then a countdown that can still be stopped.
  const confirmTwice = async (key: "data" | "profile", confirmText: string) => {
    const sure = await dialog.confirm({ title: t(`${key}.deleteTitle`), message: t(`${key}.deleteMessage`), confirmText, destructive: true });
    if (!sure) return false;
    return dialog.confirm({
      title: t(`${key}.deleteFinalTitle`),
      message: t(`${key}.deleteFinalMessage`),
      cancelText: t("profile.keep"),
      destructive: true,
      countdown: { seconds: DELETE_COUNTDOWN_S, autoConfirm: true },
    });
  };

  const removeData = async () => {
    if (!(await confirmTwice("data", t("data.delete")))) return;
    try {
      const { user: next } = await whileBlocking(t("data.deleting"), async () => {
        const result = await api.del<{ user: User }>("/data/all");
        await wipeLocal({ keepMeta: true });
        await setMeta({ epoch: String(result.user.dataEpoch), cursor: "0" });
        deleteLocalPhotoFiles();
        return result;
      });
      acceptUser(next);
      toast.show(t("data.deleted"));
    } catch (error) {
      showError(error);
    }
  };

  const removeAccount = async () => {
    if (!(await confirmTwice("profile", t("profile.deleteAccount")))) return;
    setDeleting(true);
    try {
      await deleteAccount();
      deleteLocalPhotoFiles();
      toast.show(t("profile.deleted"));
    } catch (error) {
      showError(error);
      setDeleting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.profile")} left="none" />
      <KeyboardAwareScrollView bottomOffset={KEYBOARD_GAP} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, gap: spacing.lg }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Avatar icon={draft?.icon ?? user.avatar.icon} color={draft?.color ?? user.avatar.color} size={64} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="title" numberOfLines={1}>
                {draft?.name.trim() || user.name}
              </AppText>
              <AppText variant="caption" secondary numberOfLines={1}>
                {user.email}
              </AppText>
            </View>
            <IconButton
              icon={draft ? "close" : "pencil"}
              label={t(draft ? "common.cancel" : "common.edit")}
              onPress={() => setDraft(draft ? null : { name: user.name, icon: user.avatar.icon, color: user.avatar.color })}
            />
          </View>
          {draft && (
            <>
              <TextField
                label={t("profile.name")}
                value={draft.name}
                onChangeText={(name) => setDraft({ ...draft, name })}
                maxLength={50}
                error={draft.name.trim() ? undefined : t("common.required")}
              />
              <IconPicker label={t("profile.icon")} sections={AVATAR_ICON_SECTIONS} value={draft.icon} color={draft.color} onChange={(icon) => setDraft({ ...draft, icon })} />
              <ColorPicker label={t("profile.color")} value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
              <Button title={t("common.save")} icon="check" onPress={saveProfile} disabled={!draft.name.trim()} />
            </>
          )}
        </View>

        <SettingsCard title={t("drinks.mine")}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: spacing.sm }}>
            {ownDrinks.map((drink) => (
              <Pressable
                key={drink.id}
                onPress={() => openOwnDrink(drink)}
                accessibilityRole="button"
                accessibilityLabel={`${t("common.edit")}: ${drink.name}`}
                style={({ pressed }) => ({ width: "25%", alignItems: "center", gap: spacing.xs, padding: spacing.xs, borderRadius: radius.md, backgroundColor: pressed ? colors.selected : "transparent" })}
              >
                <DrinkIcon look={lookOf(drink)} size={48} />
                <AppText variant="caption" numberOfLines={1}>
                  {drink.name}
                </AppText>
              </Pressable>
            ))}
            <Pressable
              onPress={() => openOwnDrink(null)}
              accessibilityRole="button"
              accessibilityLabel={t("drinks.new")}
              style={({ pressed }) => ({ width: "25%", alignItems: "center", gap: spacing.xs, padding: spacing.xs, borderRadius: radius.md, backgroundColor: pressed ? colors.selected : "transparent" })}
            >
              <View style={{ width: 48, height: 48, borderRadius: radius.md, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.textSecondary, alignItems: "center", justifyContent: "center" }}>
                <MaterialCommunityIcons name="plus" size={26} color={colors.text} />
              </View>
              <AppText variant="caption" numberOfLines={1}>
                {t("common.add")}
              </AppText>
            </Pressable>
          </View>
        </SettingsCard>

        <SettingsCard title={t("nav.settings")}>
          <SelectField label={t("settings.language")} value={user.language} options={languages} onChange={(language) => save({ language })} />
          <SelectField label={t("onboarding.currency")} value={user.baseCurrency} options={currencies} pinned={pinned} onChange={(baseCurrency) => save({ baseCurrency })} />
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">{t("settings.theme")}</AppText>
            <SegmentedSwitch options={THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))} value={user.theme} onChange={(theme) => save({ theme })} />
          </View>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">{t("settings.firstDay")}</AppText>
            <SegmentedSwitch
              options={FIRST_DAYS.map((day) => ({ value: String(day), label: weekdays[day] }))}
              value={String(user.settings.firstDayOfWeek)}
              onChange={(day) => save({ settings: { firstDayOfWeek: Number(day) } })}
            />
          </View>
        </SettingsCard>

        <SettingsCard title={t("settings.security")} flush>
          <SettingsLink icon="lock-reset" label={t(user.hasPassword ? "password.title" : "password.setTitle")} hint={t("password.linkHint")} onPress={() => router.push("/password")} />
          <SettingsLink icon="cellphone-link" label={t("sessions.title")} hint={t("sessions.hint")} onPress={() => router.push("/sessions")} />
          <SettingsLink icon="logout" label={t("profile.logout")} onPress={logout} />
        </SettingsCard>

        <SettingsCard title={t("settings.data")} flush>
          <SyncIndicator />
          <SettingsLink icon="delete-sweep-outline" label={t("data.delete")} hint={t("data.deleteHint")} onPress={removeData} danger />
          <SettingsLink icon="account-remove-outline" label={t("profile.deleteAccount")} onPress={removeAccount} disabled={deleting} danger />
        </SettingsCard>

        <AppText variant="caption" secondary style={{ textAlign: "center" }}>
          AlcoList {Application.nativeApplicationVersion ?? ""}
        </AppText>
      </KeyboardAwareScrollView>
    </View>
  );
}
