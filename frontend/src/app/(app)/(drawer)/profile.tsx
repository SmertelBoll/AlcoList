import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { router } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { ApiError, api } from "@/api/client";
import type { User, UserPatch } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { AVATAR_ICON_SECTIONS } from "@/constants/appearance";
import { lookOf, useDrinks } from "@/data/drinks";
import { useCollection } from "@/data/hooks";
import { setMeta, wipeLocal } from "@/data/store";
import { planAlcogram } from "@/data/alcogram";
import { exportData, exportToExcel, planImport, runImport, type ImportPlan } from "@/data/transfer";
import { useI18n } from "@/i18n/I18nProvider";
import { useLanguageOptions } from "@/i18n/languages";
import { useTheme, type ThemeMode } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { useCurrencyOptions, usePinnedCurrencies } from "@/utils/currency";
import { capitalize, todayLocal, weekdayNames } from "@/utils/dates";
import { canUseFiles, pickFile, saveFile } from "@/utils/files";
import { XLSX_MIME } from "@/utils/xlsx";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { useDialog } from "@/components/AppDialog";
import { usePagePadding, useWide } from "@/utils/useWide";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { whileBlocking } from "@/components/BlockingOverlay";
import { Button } from "@/components/Button";
import { ColorPicker } from "@/components/ColorPicker";
import { DrinkIcon } from "@/components/DrinkIcon";
import { HandleCard } from "@/components/HandleCard";
import { IconPicker } from "@/components/IconPicker";
import { Columns } from "@/components/Columns";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { SelectField } from "@/components/SelectField";
import { SyncIndicator } from "@/components/SyncIndicator";
import { TextField } from "@/components/TextField";
import { useToast } from "@/components/Toast";
import { ChoiceField } from "@/components/settings/ChoiceField";
import { SettingsCard, SettingsLink } from "@/components/settings/SettingsCard";
import { useSheet } from "@/components/sheet/SheetProvider";

const THEMES: ThemeMode[] = ["system", "light", "dark"];
// Monday first, as in the calendar.
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const DELETE_COUNTDOWN_S = 10;

export default function ProfileScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const toast = useToast();
  const dialog = useDialog();
  const { user, updateMe, acceptUser, signOut, deleteAccount } = useAuth();
  const { openOwnDrink } = useSheet();
  const ownDrinks = useCollection("drinks").filter((drink) => !drink.hidden);
  const drinks = useDrinks();
  const languages = useLanguageOptions(user?.language);
  const currencies = useCurrencyOptions();
  const pinned = usePinnedCurrencies();
  // The profile being edited; null while it's only shown.
  const [draft, setDraft] = useState<{ name: string; icon: string; color: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const padding = usePagePadding();
  const wide = useWide();

  const weekdays = useMemo(() => {
    // From Sunday on.
    const names = weekdayNames(lang, 0, "long");
    return WEEKDAYS.map((day) => ({ value: String(day), label: capitalize(names[day]) }));
  }, [lang]);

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
        return result;
      });
      acceptUser(next);
      toast.show(t("data.deleted"));
    } catch (error) {
      showError(error);
    }
  };

  const exportFile = async () => {
    try {
      const { text, missingPhotos } = await whileBlocking(t("data.export"), exportData);
      saveFile(`alcolist-${todayLocal()}.json`, text, "application/json");
      if (missingPhotos) toast.show(t("data.exportNoPhotos"));
    } catch (error) {
      showError(error);
    }
  };

  const exportExcel = () => {
    try {
      saveFile(`alcolist-${todayLocal()}.xlsx`, exportToExcel(t, (id) => drinks.get(id).name), XLSX_MIME);
    } catch (error) {
      showError(error);
    }
  };

  const importFile = async () => {
    const text = await pickFile();
    if (text === null) return;
    const plan = planImport(text);
    if (!plan) return toast.show(t("data.importBadFile"), { kind: "error" });
    await addFromFile(t("data.import"), plan);
  };

  const importAlcogram = async () => {
    // Phones know a CSV file under different types.
    const text = await pickFile(".csv,text/csv,text/comma-separated-values,application/csv,application/vnd.ms-excel");
    if (text === null) return;
    const plan = planAlcogram(text, user.baseCurrency ?? "USD", currencies.map((option) => option.value));
    if (!plan) return toast.show(t("data.alcogramBadFile"), { kind: "error" });
    await addFromFile(t("data.alcogram"), plan, plan.skipped);
  };

  const addFromFile = async (title: string, plan: ImportPlan, skipped = 0) => {
    const unread = skipped ? t("data.importSkipped", { count: skipped }) : "";
    const { entries, dayNotes } = plan;
    if (!plan.drinks.length && !entries.length && !dayNotes.length) return toast.show(unread || t("data.importNothing"));
    const ok = await dialog.confirm({
      title,
      message: [t("data.importFound", { entries: entries.length, drinks: plan.drinks.length, notes: dayNotes.filter((note) => note.text).length }), unread].filter(Boolean).join("\n\n"),
      confirmText: t("common.add"),
    });
    if (!ok) return;
    try {
      await whileBlocking(title, () => runImport(plan, user.id));
      toast.show(t("data.imported"));
    } catch (error) {
      showError(error);
    }
  };

  const removeAccount = async () => {
    if (!(await confirmTwice("profile", t("profile.deleteAccount")))) return;
    setDeleting(true);
    try {
      await deleteAccount();
      toast.show(t("profile.deleted"));
    } catch (error) {
      showError(error);
      setDeleting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.profile")} left="menu" />
      <KeyboardAwareScrollView bottomOffset={KEYBOARD_GAP} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding, paddingTop: wide ? spacing.sm : padding, gap: spacing.lg }}>
        <Columns
          left={
            <>
              <View style={{ alignItems: "center", gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, paddingBottom: draft ? spacing.lg : spacing.sm }}>
                <Avatar icon={draft?.icon ?? user.avatar.icon} color={draft?.color ?? user.avatar.color} size={88} />
                <AppText variant="title" style={{ textAlign: "center" }}>
                  {draft?.name.trim() || user.name}
                </AppText>
                <AppText secondary style={{ textAlign: "center" }}>
                  {user.email}
                </AppText>
                {!draft && (
                  <Button
                    title={t("common.edit")}
                    icon="pencil-outline"
                    variant="text"
                    onPress={() => setDraft({ name: user.name, icon: user.avatar.icon, color: user.avatar.color })}
                  />
                )}
              </View>

              {draft && (
                <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.md }}>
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
                  <Button title={t("common.cancel")} variant="text" onPress={() => setDraft(null)} />
                </View>
              )}

              <HandleCard />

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
                <ChoiceField
                  label={t("settings.firstDay")}
                  value={String(user.settings.firstDayOfWeek)}
                  options={weekdays}
                  onChange={(day) => save({ settings: { firstDayOfWeek: Number(day) } })}
                />
              </SettingsCard>

            </>
          }
          right={
            <>
              <SettingsCard title={t("settings.data")} flush>
                <SyncIndicator />
                {canUseFiles && (
                  <>
                    <SettingsLink icon="tray-arrow-down" label={t("data.export")} hint={t("data.exportHint")} onPress={exportFile} />
                    <SettingsLink icon="tray-arrow-up" label={t("data.import")} hint={t("data.importHint")} onPress={importFile} />
                    <SettingsLink icon="file-delimited-outline" label={t("data.alcogram")} hint={t("data.alcogramHint", { mix: t("drink.mix") })} onPress={importAlcogram} />
                    <SettingsLink icon="microsoft-excel" label={t("data.excel")} hint={t("data.excelHint")} onPress={exportExcel} />
            </>
          )}
          <SettingsLink icon="delete-sweep-outline" label={t("data.delete")} hint={t("data.deleteHint")} onPress={removeData} danger />
        </SettingsCard>

        <SettingsCard title={t("nav.friends")}>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="label">{t("friends.share")}</AppText>
            <SegmentedSwitch
              options={[
                { value: "on", label: t("common.yes") },
                { value: "off", label: t("common.no") },
              ]}
              value={user.settings.shareWithFriends === false ? "off" : "on"}
              onChange={(value) => save({ settings: { shareWithFriends: value === "on" } })}
            />
            <AppText variant="caption" secondary>
              {t("friends.shareHint")}
            </AppText>
          </View>
        </SettingsCard>

        <SettingsCard title={t("settings.security")} flush>
          <SettingsLink icon="lock-reset" label={t(user.hasPassword ? "password.title" : "password.setTitle")} hint={t("password.linkHint")} onPress={() => router.push("/password")} />
          <SettingsLink icon="cellphone-link" label={t("sessions.title")} hint={t("sessions.hint")} onPress={() => router.push("/sessions")} />
        </SettingsCard>

        <View style={{ gap: spacing.sm }}>
          <Button title={t("profile.logout")} icon="logout" variant="secondary" onPress={logout} />
          <Button title={t("profile.deleteAccount")} icon="delete-outline" variant="danger" onPress={removeAccount} loading={deleting} />
        </View>

        <AppText variant="caption" secondary selectable style={{ textAlign: "center" }}>
          {t("profile.accountId", { id: user.id })}
        </AppText>
            </>
          }
        />
      </KeyboardAwareScrollView>
    </View>
  );
}
