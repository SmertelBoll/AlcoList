import { View } from "react-native";
import { router } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useAuth } from "@/auth/AuthProvider";
import { CONTEST_ICONS } from "@/constants/contests";
import { changes, useSocial, useSocialChange, type Contest } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { formatDayTitle } from "@/utils/dates";
import { formatPeriod } from "@/utils/periods";
import { useToday } from "@/utils/useToday";
import { formatVolume } from "@/utils/volume";
import { useWide } from "@/utils/useWide";
import { useDialog } from "@/components/AppDialog";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { SocialPage } from "@/components/SocialPage";

export default function ContestsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const { social } = useSocial();
  const wide = useWide();
  const create = { title: t("contests.new"), icon: "plus", onPress: () => router.push("/new-contest") } as const;

  const live = social.contests.filter(({ state }) => state !== "cancelled");
  const invited = (contest: Contest) => contest.members.some(({ userId, status }) => userId === user?.id && status === "invited");
  const sections = [
    { title: t("contests.invited"), items: live.filter(invited) },
    { title: t("contests.running"), items: live.filter((contest) => !invited(contest) && (contest.state === "active" || contest.state === "deciding")) },
    { title: t("contests.pending"), items: live.filter((contest) => !invited(contest) && contest.state === "pending") },
    { title: t("contests.finished"), items: live.filter(({ state }) => state === "finished") },
  ].filter(({ items }) => items.length);

  return (
    <SocialPage title={t("nav.contests")} action={create}>
      {!wide && <Button {...create} />}
      {sections.length ? (
        sections.map(({ title, items }) => (
          <View key={title} style={{ gap: spacing.sm }}>
            <AppText variant="heading">{title}</AppText>
            {items.map((contest) => (
              <ContestCard key={contest.id} contest={contest} invited={invited(contest)} />
            ))}
          </View>
        ))
      ) : (
        <View style={{ alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, backgroundColor: colors.surface }}>
          <MaterialCommunityIcons name="sword-cross" size={48} color={colors.textSecondary} />
          <AppText secondary style={{ textAlign: "center" }}>
            {t("contests.empty")}
          </AppText>
        </View>
      )}
    </SocialPage>
  );
}

function ContestCard({ contest, invited }: { contest: Contest; invited: boolean }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { social } = useSocial();
  const change = useSocialChange();
  const dialog = useDialog();
  const today = useToday();
  const { id, kind, state, start, end, until, days, stake, winners, creatorId } = contest;
  const streak = kind === "sober" || kind === "drinking";
  const over = state === "finished";

  const length = start
    ? end
      ? formatPeriod({ kind: "custom", start, end }, lang)
      : t("contests.since", { date: formatDayTitle(start, lang) })
    : until
      ? t("contests.until", { date: formatDayTitle(until, lang) })
      : days
        ? t("contests.days", { count: days })
        : t("contests.endless");
  const note = state === "deciding" ? t("contests.deciding") : start && start > today ? t("contests.startsOn", { date: formatDayTitle(start, lang) }) : null;

  const better = kind === "least" ? 1 : -1;
  const members = [...contest.members].sort((a, b) => Number(a.status === "invited") - Number(b.status === "invited") || (a.score - b.score) * better);
  const score = (value: number) => (streak ? t("contests.days", { count: value }) : formatVolume(value, lang, t));
  // Only one's own can be corrected.
  const unknown = contest.members.find(({ userId }) => userId === user?.id)?.unknown ?? 0;

  const quit = async () => {
    const mine = state === "pending" && creatorId === user?.id;
    const ok = await dialog.confirm({
      title: t(mine ? "contests.withdrawTitle" : "contests.quitTitle"),
      message: mine ? undefined : t("contests.quitMessage"),
      confirmText: t(mine ? "contests.withdraw" : "contests.quit"),
      destructive: true,
    });
    if (ok) change(() => changes.quitContest(id));
  };

  return (
    <View style={{ gap: 12, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: over ? colors.tonal : colors.accent }}>
          <MaterialCommunityIcons name={CONTEST_ICONS[kind]} size={24} color={over ? colors.text : colors.onAccent} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="heading">{t(`contests.${kind}`)}</AppText>
          <AppText variant="caption" secondary>
            {length}
          </AppText>
        </View>
      </View>

      {stake ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <MaterialCommunityIcons name="gift-outline" size={20} color={colors.textSecondary} />
          <AppText style={{ flex: 1 }}>{stake}</AppText>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        {members.map((member) => {
          const person = social.people[member.userId];
          const won = winners.includes(member.userId);
          return (
            <View key={member.userId} accessible style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: member.status === "invited" ? 0.6 : 1 }}>
              <Avatar icon={person?.avatar.icon} color={person?.avatar.color ?? colors.iconIdle} size={32} />
              <AppText numberOfLines={1} style={{ flex: 1 }}>
                {member.userId === user?.id ? t("friends.you") : (person?.name ?? t("friends.deleted"))}
              </AppText>
              {won && <MaterialCommunityIcons name="trophy" size={22} color={colors.mark} accessibilityLabel={t("contests.winner")} />}
              {streak && member.out && !over && <MaterialCommunityIcons name="flag-variant" size={18} color={colors.textSecondary} accessibilityLabel={t("contests.out")} />}
              <AppText variant="label" secondary={member.status === "invited"}>
                {member.status === "invited" ? t("together.waiting") : start ? score(member.score) : "—"}
              </AppText>
            </View>
          );
        })}
      </View>

      {over && !winners.length && <AppText variant="label">{t("contests.draw")}</AppText>}
      {note && (
        <AppText variant="caption" secondary>
          {note}
        </AppText>
      )}
      {!over && unknown > 0 && (
        <AppText variant="caption" color={colors.danger}>
          {t("contests.unknown", { count: unknown })}
        </AppText>
      )}

      {invited ? (
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Button title={t("common.decline")} variant="secondary" onPress={() => change(() => changes.quitContest(id))} style={{ flex: 1 }} />
          <Button title={t("common.accept")} onPress={() => change(() => changes.acceptContest(id))} style={{ flex: 1 }} />
        </View>
      ) : (
        !over && <Button title={t(state === "pending" ? "contests.withdraw" : "contests.quit")} variant="text" onPress={quit} />
      )}
    </View>
  );
}
