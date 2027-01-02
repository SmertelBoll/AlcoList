import { useState } from "react";
import { Pressable, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { router, useLocalSearchParams } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useAuth } from "@/auth/AuthProvider";
import type { IconName } from "@/constants/appearance";
import { CONTEST_ICONS, CONTEST_KINDS } from "@/constants/contests";
import { changes, useFriends, useSocialChange, type ContestKind } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { COLUMN_WIDTH, radius, spacing } from "@/theme/tokens";
import { formatDayTitle } from "@/utils/dates";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { currentPeriod } from "@/utils/periods";
import { useToday } from "@/utils/useToday";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { isHot, useWide } from "@/utils/useWide";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { BottomActionButton } from "@/components/BottomActionButton";
import { Button } from "@/components/Button";
import { ScreenHeader } from "@/components/ScreenHeader";
import { TextField } from "@/components/TextField";
import { SettingsCard } from "@/components/settings/SettingsCard";

type Length = "week" | "month" | "days" | "endless";
const MAX_FRIENDS = 9;
const MAX_DAYS = 365;
const STAKE_MAX = 100;

export default function NewContestScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { friend } = useLocalSearchParams<{ friend?: string }>();
  const friends = useFriends();
  const change = useSocialChange();
  const today = useToday();
  const bottomSpace = useBottomSpace();
  const wide = useWide();
  const [kind, setKind] = useState<ContestKind>("most");
  const [chosen, setChosen] = useState<string[]>(friend ? [friend] : []);
  const [length, setLength] = useState<Length>("month");
  const [days, setDays] = useState("7");
  const [stake, setStake] = useState("");
  const [saving, setSaving] = useState(false);

  const firstDay = user?.settings.firstDayOfWeek ?? 1;
  const streak = kind === "sober" || kind === "drinking";
  const picked = length === "endless" && !streak ? "month" : length;
  const until = picked === "week" || picked === "month" ? currentPeriod(picked, firstDay).end : null;
  const count = Number(days);
  const badDays = picked === "days" && !(Number.isInteger(count) && count >= 1 && count <= MAX_DAYS);
  // One without alcohol starts tomorrow, so it can't end today.
  const tooShort = kind === "sober" && until !== null && until <= today;

  const toggle = (id: string) => setChosen((list) => (list.includes(id) ? list.filter((item) => item !== id) : list.length < MAX_FRIENDS ? [...list, id] : list));

  const save = async () => {
    setSaving(true);
    const ok = await change(() => changes.createContest({ kind, friends: chosen, until, days: picked === "days" ? count : null, stake: stake.trim() }), t("contests.created"));
    setSaving(false);
    if (!ok) return;
    router.dismissAll();
    router.navigate("/contests");
  };

  const action = { title: t("contests.send"), icon: "send", onPress: save, loading: saving, disabled: !chosen.length || badDays || tooShort } as const;
  const lengths: { value: Length; label: string; hint?: string }[] = [
    { value: "week", label: t("contests.week"), hint: formatDayTitle(currentPeriod("week", firstDay).end, lang) },
    { value: "month", label: t("contests.month"), hint: formatDayTitle(currentPeriod("month", firstDay).end, lang) },
    { value: "days", label: t("contests.someDays") },
    ...(streak ? [{ value: "endless" as const, label: t("contests.endless") }] : []),
  ];

  return (
    <View style={{ flex: 1, width: "100%", maxWidth: COLUMN_WIDTH + spacing.lg * 2, alignSelf: "center", backgroundColor: colors.background }}>
      <ScreenHeader title={t("contests.new")} home="/contests" action={action} />
      <KeyboardAwareScrollView bottomOffset={KEYBOARD_GAP} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, paddingBottom: bottomSpace, gap: spacing.lg }}>
        <SettingsCard title={t("contests.what")} flush>
          {CONTEST_KINDS.map((value) => (
            <Choice key={value} icon={CONTEST_ICONS[value]} label={t(`contests.${value}`)} hint={t(value === "most" || value === "least" ? "contests.pureHint" : `contests.${value}Hint`)} chosen={value === kind} onPress={() => setKind(value)} />
          ))}
        </SettingsCard>

        <SettingsCard title={t("contests.who")} flush>
          {friends.length ? (
            friends.map((person) => (
              <Choice
                key={person.id}
                many
                left={<Avatar icon={person.avatar.icon} color={person.avatar.color} size={36} />}
                label={person.name}
                hint={`@${person.handle}`}
                chosen={chosen.includes(person.id)}
                onPress={() => toggle(person.id)}
              />
            ))
          ) : (
            <View style={{ alignItems: "center", gap: spacing.sm, padding: spacing.md }}>
              <AppText secondary style={{ textAlign: "center" }}>
                {t("friends.empty")}
              </AppText>
              <Button title={t("friends.add")} variant="secondary" onPress={() => router.navigate("/friends")} />
            </View>
          )}
        </SettingsCard>

        <SettingsCard title={t("contests.length")} flush>
          {lengths.map(({ value, label, hint }) => (
            <Choice key={value} label={label} hint={hint} chosen={value === picked} onPress={() => setLength(value)} />
          ))}
          {picked === "days" && (
            <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
              <TextField
                label={t("contests.howMany")}
                value={days}
                onChangeText={(text) => setDays(text.replace(/\D/g, "").slice(0, 3))}
                inputMode="numeric"
                error={badDays ? t("contests.daysInvalid", { max: MAX_DAYS }) : undefined}
              />
            </View>
          )}
          {tooShort && (
            <AppText variant="caption" color={colors.danger} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
              {t("contests.tooShort")}
            </AppText>
          )}
        </SettingsCard>

        <SettingsCard title={t("contests.stake")}>
          <TextField label={t("contests.stakeExample")} value={stake} onChangeText={setStake} maxLength={STAKE_MAX} />
        </SettingsCard>
      </KeyboardAwareScrollView>
      {!wide && <BottomActionButton {...action} />}
    </View>
  );
}

function Choice({ icon, left, label, hint, chosen, many, onPress }: { icon?: IconName; left?: React.ReactNode; label: string; hint?: string; chosen: boolean; many?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const mark: IconName = many ? (chosen ? "checkbox-marked" : "checkbox-blank-outline") : chosen ? "radiobox-marked" : "radiobox-blank";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={many ? "checkbox" : "radio"}
      accessibilityState={{ checked: chosen }}
      accessibilityLabel={label}
      style={(state) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: isHot(state) ? colors.selected : "transparent" })}
    >
      {left ?? (icon && <MaterialCommunityIcons name={icon} size={24} color={colors.text} />)}
      <View style={{ flex: 1, gap: 2 }}>
        <AppText>{label}</AppText>
        {hint ? (
          <AppText variant="caption" secondary>
            {hint}
          </AppText>
        ) : null}
      </View>
      <MaterialCommunityIcons name={mark} size={24} color={chosen ? colors.mark : colors.textSecondary} />
    </Pressable>
  );
}
