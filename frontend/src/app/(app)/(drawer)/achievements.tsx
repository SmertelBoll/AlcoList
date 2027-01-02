import { ScrollView, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useAchievements, type Achievement } from "@/data/achievements";
import { useDrinks } from "@/data/drinks";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { capitalize, weekdayNames } from "@/utils/dates";
import { usePagePadding, useWide } from "@/utils/useWide";
import { AppText } from "@/components/AppText";
import { ScreenHeader } from "@/components/ScreenHeader";

// The earned ones first, then the nearest to being earned.
export default function AchievementsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const all = useAchievements();
  const padding = usePagePadding();
  const wide = useWide();
  const share = (item: Achievement) => item.value / item.goal;
  const sorted = [...all].sort((a, b) => share(b) - share(a));
  const earned = all.filter((item) => item.earned).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={t("nav.achievements")}
        left="menu"
        right={
          <AppText variant="heading" secondary style={{ marginHorizontal: spacing.sm }}>
            {earned} / {all.length}
          </AppText>
        }
      />
      <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, padding, paddingTop: wide ? spacing.sm : padding }}>
        {sorted.map((item) => (
          <Card key={item.id} item={item} />
        ))}
      </ScrollView>
    </View>
  );
}

function Card({ item }: { item: Achievement }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const drinks = useDrinks();
  const { hint, goal, value, earned } = item;
  const text =
    "drink" in hint
      ? `${drinks.get(hint.drink).name} ×${goal}`
      : "weekday" in hint
        ? t("ach.hint.weekday", { day: capitalize(weekdayNames(lang, 0, "long")[hint.weekday]), count: goal })
        : t(`ach.hint.${hint.key}`, { count: goal });
  return (
    <View
      accessible
      accessibilityLabel={`${t(`ach.${item.id}`)}. ${text}. ${value} / ${goal}`}
      style={{ flexGrow: 1, flexBasis: 300, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}
    >
      <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: earned ? colors.accent : colors.tonal }}>
        <MaterialCommunityIcons name={item.icon} size={28} color={earned ? colors.onAccent : colors.textSecondary} />
      </View>
      <View style={{ flex: 1, gap: spacing.xs }}>
        <AppText variant="heading" secondary={!earned}>
          {t(`ach.${item.id}`)}
        </AppText>
        <AppText variant="caption" secondary>
          {text}
        </AppText>
        {!earned && goal > 1 && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.tonal }}>
              <View style={{ width: `${(value / goal) * 100}%`, height: 6, borderRadius: 3, backgroundColor: colors.chart }} />
            </View>
            <AppText variant="caption" secondary>
              {value} / {goal}
            </AppText>
          </View>
        )}
      </View>
    </View>
  );
}
