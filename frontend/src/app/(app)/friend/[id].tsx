import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useAuth } from "@/auth/AuthProvider";
import { daysOf, drinkFinder, useDrinks } from "@/data/drinks";
import { useCollection } from "@/data/hooks";
import { useRates } from "@/data/rates";
import { changes, useFriendCalendar, useSocial, useSocialChange, useTogetherDays, type FriendCalendar, type Person } from "@/data/social";
import { periodStats, soberUntil } from "@/data/stats";
import type { Entry } from "@/data/types";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { COLUMN_WIDTH, radius, spacing } from "@/theme/tokens";
import { capitalize, formatDayTitle, formatMonthTitle, weekdayNames } from "@/utils/dates";
import { currentPeriod, formatPeriod, isLatestPeriod, shiftPeriod, type PeriodRange } from "@/utils/periods";
import { useToday } from "@/utils/useToday";
import { formatVolume } from "@/utils/volume";
import { useDialog } from "@/components/AppDialog";
import { AppText } from "@/components/AppText";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { RangeModal } from "@/components/CalendarModal";
import { Companions } from "@/components/Companions";
import { DrinkIcon } from "@/components/DrinkIcon";
import { IconButton } from "@/components/IconButton";
import { MonthPage } from "@/components/MonthPage";
import { Pager } from "@/components/Pager";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { Skeleton } from "@/components/Skeleton";
import { PeriodRow } from "@/components/stats/PeriodRow";

type Tab = "compare" | "calendar";

export default function FriendScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { social } = useSocial();
  const { calendar, error, retry } = useFriendCalendar(id);
  const change = useSocialChange();
  const dialog = useDialog();
  const [view, setView] = useState<Tab>("compare");
  const person = social.people[id];

  const more = async () => {
    const choice = await dialog.choose({
      title: person.name,
      options: [
        { value: "remove", label: t("friends.remove") },
        { value: "block", label: t("friends.block"), destructive: true },
      ],
    });
    if (choice !== "remove" && choice !== "block") return;
    const ok = await dialog.confirm({
      title: t(`friends.${choice}Title`, { name: person.name }),
      message: t(`friends.${choice}Message`),
      confirmText: t(`friends.${choice}`),
      destructive: true,
    });
    if (!ok || !(await change(() => changes[choice](id)))) return;
    if (router.canGoBack()) router.back();
    else router.replace("/friends");
  };

  return (
    <View style={{ flex: 1, width: "100%", maxWidth: COLUMN_WIDTH + spacing.lg * 2, alignSelf: "center", backgroundColor: colors.background }}>
      <ScreenHeader title={person?.name ?? ""} home="/friends" right={person && <IconButton icon="dots-vertical" label={t("common.more")} plain onPress={more} />}>
        <View style={{ paddingHorizontal: spacing.md }}>
          <SegmentedSwitch
            compact
            options={[
              { value: "compare", label: t("friends.compare") },
              { value: "calendar", label: t("nav.calendar") },
            ]}
            value={view}
            onChange={setView}
          />
        </View>
      </ScreenHeader>
      {person && calendar ? (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}>
          {view === "compare" ? <Compare person={person} calendar={calendar} /> : <FriendMonth person={person} calendar={calendar} />}
          <Button title={t("contests.challenge")} icon="sword-cross" variant="secondary" onPress={() => router.push({ pathname: "/new-contest", params: { friend: id } })} />
        </ScrollView>
      ) : error ? (
        <View style={{ alignItems: "center", gap: spacing.md, padding: spacing.xl }}>
          <MaterialCommunityIcons name={error === "friends.private" ? "eye-off-outline" : "wifi-off"} size={48} color={colors.textSecondary} />
          <AppText secondary style={{ textAlign: "center" }}>
            {t(error)}
          </AppText>
          {error === "friends.private" ? (
            <Button title={t("contests.challenge")} icon="sword-cross" variant="secondary" onPress={() => router.push({ pathname: "/new-contest", params: { friend: id } })} />
          ) : (
            <Button title={t("social.retry")} icon="refresh" variant="secondary" onPress={retry} />
          )}
        </View>
      ) : (
        <Skeleton shape="list" />
      )}
    </View>
  );
}

type Span = "week" | "month" | "year" | "all" | "custom";
const SPANS: Span[] = ["week", "month", "year", "all"];

// Both calendars counted the same way, side by side, over any period.
function Compare({ person, calendar }: { person: Person; calendar: FriendCalendar }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const today = useToday();
  const entries = useCollection("entries");
  const rates = useRates();
  const drinks = useDrinks();
  const firstDay = user?.settings.firstDayOfWeek ?? 1;
  const [span, setSpan] = useState<Span>("month");
  const [moved, setMoved] = useState<PeriodRange | null>(null);
  const [choosing, setChoosing] = useState(false);

  const range = useMemo<PeriodRange>(() => {
    if (moved) return moved;
    if (span !== "all" && span !== "custom") return currentPeriod(span, firstDay);
    const start = [...entries, ...calendar.entries].reduce((earliest, { date }) => (date < earliest ? date : earliest), today);
    return { kind: "custom", start, end: today };
  }, [moved, span, firstDay, entries, calendar, today]);

  const [mine, theirs] = useMemo(() => [entries, calendar.entries].map((list) => periodStats(list, range, today, "USD", rates)), [entries, calendar, range, today, rates]);
  const theirDrink = drinkFinder(drinks, calendar.drinks);
  const volume = (value: number) => formatVolume(value, lang, t);
  const show = (next: PeriodRange | null, nextSpan = span) => {
    setSpan(nextSpan);
    setMoved(next);
  };

  const rows = [
    { label: t("stats.pure"), values: [mine.pureAlcohol, theirs.pureAlcohol], format: volume },
    { label: t("entry.volume"), values: [mine.volume, theirs.volume], format: volume },
    { label: t("stats.daysDrank"), values: [mine.drankDays, theirs.drankDays], format: String },
    { label: t("stats.soberDays"), values: [mine.soberDays, theirs.soberDays], format: String },
    { label: t("stats.longest"), values: [mine.longestSober, theirs.longestSober], format: String },
  ];
  const favourites = [mine.drinks[0] && drinks.get(mine.drinks[0].drinkId), theirs.drinks[0] && theirDrink(theirs.drinks[0].drinkId)];

  return (
    <>
      <View style={{ gap: spacing.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <SegmentedSwitch compact onPage options={SPANS.map((value) => ({ value, label: t(value === "all" ? "stats.all" : `periods.${value}`) }))} value={span} onChange={(next) => show(null, next)} />
          </View>
          <IconButton icon="calendar-range" label={t("periods.custom")} active={span === "custom"} onPress={() => setChoosing(true)} />
        </View>
        <PeriodRow
          title={capitalize(formatPeriod(range, lang))}
          single={span === "all"}
          onPrevious={() => show(shiftPeriod(range, -1, firstDay))}
          onNext={isLatestPeriod(range) ? null : () => show(shiftPeriod(range, 1, firstDay))}
        />
      </View>

      <View style={{ gap: spacing.lg, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
        <View style={{ flexDirection: "row" }}>
          {[{ name: t("friends.you"), avatar: user?.avatar }, person].map(({ name, avatar }, index) => (
            <View key={index} style={{ flex: 1, alignItems: "center", gap: spacing.xs }}>
              <Avatar icon={avatar?.icon} color={avatar?.color} size={56} />
              <AppText variant="label" numberOfLines={1}>
                {name}
              </AppText>
            </View>
          ))}
        </View>

        {rows.map(({ label, values, format }) => {
          const top = Math.max(...values);
          return (
            <View key={label} accessible accessibilityLabel={`${label}. ${t("friends.you")}: ${format(values[0])}. ${person.name}: ${format(values[1])}`} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <AppText variant="heading" numberOfLines={1} style={{ minWidth: 72 }}>
                  {format(values[0])}
                </AppText>
                <AppText variant="caption" secondary style={{ flex: 1, textAlign: "center" }}>
                  {label}
                </AppText>
                <AppText variant="heading" numberOfLines={1} style={{ minWidth: 72, textAlign: "right" }}>
                  {format(values[1])}
                </AppText>
              </View>
              {/* Both grow from the middle; the larger one is the full half. */}
              <View style={{ flexDirection: "row", gap: 4 }}>
                {values.map((value, index) => (
                  <View key={index} style={{ flex: 1, height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: colors.tonal, alignItems: index ? "flex-start" : "flex-end" }}>
                    <View style={{ width: `${top ? (value / top) * 100 : 0}%`, height: 8, borderRadius: 4, backgroundColor: value === top ? colors.chart : colors.textSecondary }} />
                  </View>
                ))}
              </View>
            </View>
          );
        })}

        {(favourites[0] || favourites[1]) && (
          <View style={{ gap: spacing.sm }}>
            <AppText variant="caption" secondary style={{ textAlign: "center" }}>
              {t("friends.favourite")}
            </AppText>
            <View style={{ flexDirection: "row" }}>
              {favourites.map((drink, index) => (
                <View key={index} style={{ flex: 1, alignItems: "center", gap: spacing.xs }}>
                  {drink ? (
                    <>
                      <DrinkIcon look={drink.look} size={56} />
                      <AppText variant="label" numberOfLines={1}>
                        {drink.name}
                      </AppText>
                    </>
                  ) : (
                    <AppText secondary>—</AppText>
                  )}
                </View>
              ))}
            </View>
          </View>
        )}
      </View>

      {choosing && (
        <RangeModal value={range} onClose={() => setChoosing(false)} onChange={(start, end) => show({ kind: "custom", start, end }, "custom")} />
      )}
    </>
  );
}

const MONTH_HEIGHT = 6 * 62;
// Fifty years back; nothing ahead, where a friend has no drinks yet.
const MONTHS_BACK = 600;
const NO_ENTRIES: Entry[] = [];

// The friend's calendar: what was drunk and how much. Notes and money never leave the server.
function FriendMonth({ person, calendar }: { person: Person; calendar: FriendCalendar }) {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const today = useToday();
  const drinks = useDrinks();
  const shared = useTogetherDays(person.id);
  const firstDay = user?.settings.firstDayOfWeek ?? 1;
  const [page, setPage] = useState(MONTHS_BACK);
  const [day, setDay] = useState(today);
  const [width, setWidth] = useState(0);

  const days = useMemo(() => daysOf(calendar.entries), [calendar]);
  const soberDays = useMemo(() => new Set(calendar.soberDays), [calendar]);
  const drinkOf = useMemo(() => drinkFinder(drinks, calendar.drinks), [drinks, calendar]);
  // On the friend's calendar it's this user who was there.
  const together = useMemo(() => {
    if (!user) return undefined;
    const me: Person = { id: user.id, name: user.name, avatar: user.avatar, handle: user.handle ?? "" };
    return new Map([...shared].filter(([, [{ status }]]) => status === "accepted").map(([date, [{ status }]]) => [date, [{ person: me, status }]]));
  }, [shared, user]);
  const entries = days.get(day) ?? NO_ENTRIES;
  const [year, month] = today.split("-").map(Number);
  const monthOf = (item: number) => new Date(year, month - 1 + item - MONTHS_BACK, 1, 12);
  const shown = monthOf(page);

  const renderMonth = (item: number) => {
    const first = monthOf(item);
    return (
      <MonthPage
        year={first.getFullYear()}
        month={first.getMonth()}
        width={width}
        height={MONTH_HEIGHT}
        firstDay={firstDay}
        today={today}
        soberUntil={soberUntil(today)}
        soberDays={soberDays}
        days={days}
        together={together}
        drinkOf={drinkOf}
        onDay={setDay}
      />
    );
  };

  return (
    <>
      <View style={{ paddingVertical: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface }}>
        <View style={{ paddingHorizontal: spacing.sm }}>
          <PeriodRow
            title={capitalize(formatMonthTitle(shown.getFullYear(), shown.getMonth(), lang))}
            onPrevious={page > 0 ? () => setPage(page - 1) : null}
            onNext={page < MONTHS_BACK ? () => setPage(page + 1) : null}
          />
        </View>
        <View style={{ flexDirection: "row", marginHorizontal: spacing.sm, paddingVertical: spacing.sm }}>
          {weekdayNames(lang, firstDay).map((name) => (
            <AppText key={name} variant="caption" secondary style={{ flex: 1, textAlign: "center", textTransform: "capitalize" }}>
              {name}
            </AppText>
          ))}
        </View>
        <View style={{ height: MONTH_HEIGHT, marginHorizontal: spacing.sm }} onLayout={({ nativeEvent }) => setWidth(Math.floor(nativeEvent.layout.width))}>
          {width > 0 && <Pager page={page} count={MONTHS_BACK + 1} width={width} height={MONTH_HEIGHT} renderPage={renderMonth} onPage={setPage} />}
        </View>
      </View>

      <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm }}>
          <AppText variant="heading">{formatDayTitle(day, lang)}</AppText>
          {together?.has(day) && <Companions people={together.get(day)!} size={24} />}
        </View>
        {entries.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }}>
            {entries.map((entry) => {
              const drink = drinkOf(entry.drinkId);
              return (
                <View key={entry.id} accessible style={{ width: "25%", alignItems: "center", gap: 2, paddingVertical: spacing.sm }}>
                  <DrinkIcon look={drink.look} level={entry.level} size={56} />
                  <AppText variant="caption" numberOfLines={1}>
                    {drink.name}
                  </AppText>
                  <AppText variant="caption" secondary numberOfLines={1}>
                    {entry.volume} {t("entry.ml")}
                  </AppText>
                </View>
              );
            })}
          </View>
        ) : (
          <AppText secondary style={{ textAlign: "center" }}>
            {t("friends.noDrinks")}
          </AppText>
        )}
      </View>
    </>
  );
}
