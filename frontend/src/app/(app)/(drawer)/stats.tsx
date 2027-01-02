import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useAuth } from "@/auth/AuthProvider";
import { useDrinks } from "@/data/drinks";
import { useCollection } from "@/data/hooks";
import { useRates } from "@/data/rates";
import { daysSinceLast, periodStats, volumeBuckets, type Bucket } from "@/data/stats";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { addDays, capitalize, formatMonthName, formatShortDay, parseLocalDate, weekdayNames } from "@/utils/dates";
import { formatMoney } from "@/utils/money";
import { currentPeriod, formatPeriod, isLatestPeriod, shiftPeriod, type PeriodRange } from "@/utils/periods";
import { useKeptScroll } from "@/utils/useKeptScroll";
import { useToday } from "@/utils/useToday";
import { usePagePadding, useRoomy, useWide } from "@/utils/useWide";
import { formatVolume } from "@/utils/volume";
import { AppText } from "@/components/AppText";
import { RangeModal } from "@/components/CalendarModal";
import { Columns } from "@/components/Columns";
import { DrinkIcon, EmptyGlass } from "@/components/DrinkIcon";
import { IconButton } from "@/components/IconButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { Bars, ChartCard } from "@/components/stats/Bars";
import { PeriodRow } from "@/components/stats/PeriodRow";
import { ShareRing } from "@/components/stats/ShareRing";
import { StatTile } from "@/components/stats/StatTile";

type Span = "week" | "month" | "year" | "all" | "custom";
const SPANS: Span[] = ["week", "month", "year", "all"];

export default function StatsScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const today = useToday();
  const entries = useCollection("entries");
  const drinks = useDrinks();
  const rates = useRates();
  const wide = useWide();
  const roomy = useRoomy();
  const padding = usePagePadding();
  const firstDay = user?.settings.firstDayOfWeek ?? 1;
  const currency = user?.baseCurrency ?? "USD";

  const [span, setSpan] = useState<Span>("month");
  const [choosing, setChoosing] = useState(false);
  const { hold, release, minHeight, scrollProps } = useKeptScroll();
  // The chosen dates, or a period moved to with the arrows or a swipe. null: the period that includes today.
  const [moved, setMoved] = useState<PeriodRange | null>(null);

  // Moving between periods of one kind leaves the page where it was scrolled to. Another kind may be much shorter (a week
  // has fewer charts), and holding the place there would show an empty screen.
  const show = (period: PeriodRange | null, nextSpan = span) => {
    if (nextSpan === span) hold();
    else release();
    setSpan(nextSpan);
    setMoved(period);
  };

  const range = useMemo<PeriodRange>(() => {
    if (moved) return moved;
    if (span !== "all" && span !== "custom") return currentPeriod(span, firstDay);
    const first = entries.reduce((earliest, entry) => (entry.date < earliest ? entry.date : earliest), today);
    return { kind: "custom", start: first, end: today };
  }, [span, moved, firstDay, entries, today]);

  const stats = useMemo(() => periodStats(entries, range, today, currency, rates), [entries, range, today, currency, rates]);
  // The period before, as many days of it as have passed of this one: otherwise a month just begun always looks better.
  const before = useMemo(() => {
    if (span === "all") return null;
    const previous = shiftPeriod(range, -1, firstDay);
    const passed = addDays(previous.start, periodStats([], range, today, currency, rates).dayCount - 1);
    const compared: PeriodRange = { kind: "custom", start: previous.start, end: passed < previous.end ? passed : previous.end };
    return { range: compared, stats: periodStats(entries, compared, today, currency, rates) };
  }, [span, range, firstDay, entries, today, currency, rates]);
  const difference = (now: number, was: number | undefined, format: (value: number) => string) => {
    if (was === undefined) return undefined;
    const by = format(Math.abs(now - was));
    return by === format(0) ? "=" : `${now > was ? "↑" : "↓"} ${by}`;
  };
  const buckets = useMemo(() => volumeBuckets(entries, range), [entries, range]);
  const since = useMemo(() => daysSinceLast(entries, today), [entries, today]);
  const money = (minor: number) => formatMoney(Math.round(minor / 100) * 100, currency, lang);

  const weekdayShort = weekdayNames(lang, firstDay);
  // Names under the bars: at most six words side by side, whatever the language. Years stand on their own line under the
  // months, and only when the bars belong to more than one.
  const wordEvery = Math.ceil(buckets.length / 6);
  const years = new Set(buckets.map((bucket) => bucket.start.slice(0, 4))).size;
  const bucketNames = (bucket: Bucket, index: number) => {
    const date = parseLocalDate(bucket.start);
    const year = date.getFullYear();
    if (bucket.key.length === 4) return { axis: index % wordEvery === 0 ? bucket.key : "", title: bucket.key };
    if (bucket.key.length === 7) {
      const january = date.getMonth() === 0;
      // The first bar's year is left out right before a January, where there's no room for both.
      const showYear = years > 1 && (january || (index === 0 && date.getMonth() < 10));
      return {
        axis: index % wordEvery === 0 ? formatMonthName(year, date.getMonth(), lang, "short") : "",
        axisYear: showYear ? String(year) : "",
        title: `${formatMonthName(year, date.getMonth(), lang)} ${year}`,
      };
    }
    const title = formatShortDay(bucket.start, lang);
    if (range.kind === "week") return { axis: weekdayShort[index], title };
    if (range.kind === "custom") return { axis: index % wordEvery === 0 ? title : "", title };
    return { axis: index === 0 || (index + 1) % 5 === 0 ? String(index + 1) : "", title };
  };

  const topVolume = stats.drinks[0]?.volume ?? 0;

  const gap = wide ? spacing.md : spacing.sm;
  const spanSwitch = (
    <SegmentedSwitch
      compact
      onPage={wide}
      options={SPANS.map((value) => ({ value, label: t(value === "all" ? "stats.all" : `periods.${value}`) }))}
      value={span}
      onChange={(next) => show(null, next)}
    />
  );
  const rangeButton = <IconButton icon="calendar-range" label={t("periods.custom")} active={span === "custom"} onPress={() => setChoosing(true)} />;
  const periodRow = (
    <PeriodRow
      title={capitalize(formatPeriod(range, lang))}
      single={span === "all"}
      onPrevious={() => show(shiftPeriod(range, -1, firstDay))}
      onNext={isLatestPeriod(range) ? null : () => show(shiftPeriod(range, 1, firstDay))}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {roomy ? (
        // Everything in the title's row.
        <ScreenHeader
          title={t("nav.stats")}
          left="menu"
          right={
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginRight: spacing.sm }}>
              <View style={{ width: 290 }}>{periodRow}</View>
              <View style={{ width: 340 }}>{spanSwitch}</View>
              {rangeButton}
            </View>
          }
        />
      ) : (
        <ScreenHeader title={t("nav.stats")} left="menu">
          <View style={{ paddingHorizontal: padding, gap: spacing.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>{spanSwitch}</View>
              {rangeButton}
            </View>
            {periodRow}
          </View>
        </ScreenHeader>
      )}

      <ScrollView {...scrollProps} contentContainerStyle={{ minHeight, padding, paddingTop: wide ? spacing.sm : padding, gap, paddingBottom: spacing.lg }}>
        <Columns
          gap={gap}
          stretch
          left={
            <View style={{ flexDirection: "row", alignItems: "center", flexGrow: wide ? 1 : 0, gap: spacing.lg, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface }}>
              <ShareRing share={stats.share} label={t("stats.daysDrank")} />
              <View style={{ flex: 1, gap: spacing.md }}>
                <View>
                  <AppText variant="caption" secondary>
                    {t("stats.daysDrank")}
                  </AppText>
                  <AppText variant="title">
                    {stats.drankDays}
                    <AppText secondary>{` / ${stats.dayCount}`}</AppText>
                  </AppText>
                </View>
                <View>
                  <AppText variant="caption" secondary>
                    {t("stats.soberDays")}
                  </AppText>
                  <AppText variant="title">{stats.soberDays}</AppText>
                </View>
              </View>
            </View>
          }
          right={
            <>
              <View style={{ flexDirection: "row", flexGrow: 1, gap }}>
                <StatTile label={t("entry.volume")} value={formatVolume(stats.volume, lang, t)} change={difference(stats.volume, before?.stats.volume, (value) => formatVolume(value, lang, t))} />
                <StatTile label={t("stats.pure")} value={formatVolume(stats.pureAlcohol, lang, t)} change={difference(stats.pureAlcohol, before?.stats.pureAlcohol, (value) => formatVolume(value, lang, t))} />
                <StatTile label={t("stats.spent")} value={money(stats.spent)} change={difference(stats.spent, before?.stats.spent, money)} />
              </View>
              {before && (
                <AppText variant="caption" secondary style={{ textAlign: "center" }}>
                  {t("stats.versus", { period: formatPeriod(before.range, lang) })}
                </AppText>
              )}
              <View style={{ flexDirection: "row", flexGrow: 1, gap }}>
                <StatTile label={t("stats.longest")} value={String(stats.longestSober)} />
                <StatTile label={t("stats.since")} value={since === null ? "—" : String(since)} />
              </View>
            </>
          }
        />

        <Columns
          gap={gap}
          left={
            <>
              {/* The charts stay for a period without drinks too: the page looks the same and keeps its place. */}
              <ChartCard title={t("entry.volume")}>
                <Bars
                  key={`${range.kind}-${range.start}-${range.end}`}
                  format={(value, top) => formatVolume(value, lang, t, top)}
                  items={buckets.map((bucket, index) => ({ key: bucket.key, value: bucket.volume, text: formatVolume(bucket.volume, lang, t), ...bucketNames(bucket, index) }))}
                />
              </ChartCard>

              {span !== "week" && (
                <ChartCard title={t("stats.weekdays")}>
                  <Bars
                    key={`${range.kind}-${range.start}-${range.end}`}
                    format={(value) => `${value}%`}
                    items={weekdayShort.map((name, index) => {
                      const { drank, days } = stats.weekdays[(firstDay + index) % 7];
                      const share = days ? Math.round((drank / days) * 100) : 0;
                      return { key: name, axis: name, value: share, title: `${name}, ${drank} / ${days}`, text: `${share}%` };
                    })}
                  />
                </ChartCard>
              )}
            </>
          }
          right={
            <>
              {/* The last card takes whatever height is held for the scroll position. */}
              {stats.drinks.length === 0 ? (
                <View style={{ flexGrow: 1, alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, backgroundColor: colors.surface }}>
                  <EmptyGlass size={72} />
                  <AppText secondary style={{ textAlign: "center" }}>
                    {t("stats.empty")}
                  </AppText>
                </View>
              ) : (
                <ChartCard grow title={t("stats.drinks")}>
                  {stats.drinks.map((total) => {
                    const drink = drinks.get(total.drinkId);
                    return (
                      <View key={total.drinkId} accessible style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                        <DrinkIcon look={drink.look} size={44} />
                        <View style={{ flex: 1, gap: 6 }}>
                          <View style={{ flexDirection: "row", alignItems: "baseline", gap: spacing.sm }}>
                            <AppText numberOfLines={1} style={{ flexShrink: 1 }}>
                              {drink.name}
                            </AppText>
                            <AppText variant="caption" secondary style={{ flex: 1 }}>
                              ×{total.count}
                            </AppText>
                            <AppText variant="label">{formatVolume(total.volume, lang, t)}</AppText>
                          </View>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                            <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.tonal }}>
                              <View style={{ width: `${Math.max(2, (total.volume / topVolume) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: colors.chart }} />
                            </View>
                            {total.spent > 0 && (
                              <AppText variant="caption" secondary>
                                {money(total.spent)}
                              </AppText>
                            )}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </ChartCard>
              )}
            </>
          }
        />
      </ScrollView>

      {choosing && (
        <RangeModal
          value={range}
          onClose={() => setChoosing(false)}
          onChange={(start, end) => show({ kind: "custom", start, end }, "custom")}
        />
      )}
    </View>
  );
}
