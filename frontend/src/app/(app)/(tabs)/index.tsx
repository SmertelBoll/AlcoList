import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, PixelRatio, Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import Animated, { Keyframe } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth/AuthProvider";
import { useDays, useDrinks, useSoberDays } from "@/data/drinks";
import { useCollection } from "@/data/hooks";
import { useRates } from "@/data/rates";
import { periodStats, soberUntil } from "@/data/stats";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { formatMonthName, toLocalDate, weekdayNames } from "@/utils/dates";
import { formatMoney } from "@/utils/money";
import { periodContaining } from "@/utils/periods";
import { useArrowKeys } from "@/utils/arrowKeys";
import { useToday } from "@/utils/useToday";
import { useWide } from "@/utils/useWide";
import { formatVolume } from "@/utils/volume";
import { CalendarDesk } from "@/components/CalendarDesk";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import { LogoText } from "@/components/Logo";
import { MonthModal, monthIndex } from "@/components/MonthModal";
import { MIN_MONTH_HEIGHT, MonthPage } from "@/components/MonthPage";
import { useSheet } from "@/components/sheet/SheetProvider";
import { StatTile } from "@/components/stats/StatTile";

// Months the calendar can be swiped to: fifty years back and one ahead.
const MONTHS_BACK = 600;
const PAGES = Array.from({ length: MONTHS_BACK + 13 }, (_, index) => index);

// On a tall window the calendar stops growing here.
const MAX_SCREEN_HEIGHT = 860;

// Android swipes by whole physical pixels: a page of another width drifts a little further with every month.
const wholePixels = (size: number) => Math.floor(size * PixelRatio.get()) / PixelRatio.get();

const TURN_MS = 300;
// Both months of a turned page start this far aside and come to their places, slowing down. The slowing is in the steps
// themselves: a browser ignores a keyframe's easing here.
const turnFrom = (distance: number) => {
  const left = (share: number) => ({ transform: [{ translateX: distance * share }] });
  return new Keyframe({ 0: left(1), 20: left(0.6), 40: left(0.32), 60: left(0.13), 80: left(0.03), 100: left(0) }).duration(TURN_MS);
};

// Where the app opens: the current month, swiped sideways to the others.
export default function CalendarScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { openDay } = useSheet();
  const today = useToday();
  const days = useDays();
  const soberDays = useSoberDays();
  const wide = useWide();
  const { get: drinkOf } = useDrinks();
  const entries = useCollection("entries");
  const rates = useRates();

  const list = useRef<FlatList<number>>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [page, setPage] = useState(MONTHS_BACK);
  // Jumps to a month ("Today", the window with months): how many there were, and the month left while that one slides away.
  const [choosing, setChoosing] = useState(false);
  const [turn, setTurn] = useState<{ count: number; left: number | null; from: 1 | -1 }>({ count: 0, left: null, from: 1 });

  const firstDay = user?.settings.firstDayOfWeek ?? 1;
  const currency = user?.baseCurrency ?? "USD";
  const sober = soberUntil(today);
  const baseYear = Number(today.slice(0, 4));
  const baseMonth = Number(today.slice(5, 7)) - 1;
  const shown = new Date(baseYear, baseMonth + page - MONTHS_BACK, 1, 12);
  const shownDate = toLocalDate(shown);

  const stats = periodStats(entries, periodContaining("month", shownDate, firstDay), today, currency, rates, soberDays);

  // On a computer there is no list to scroll.
  const move = useCallback((by: -1 | 1) => setPage((current) => Math.min(PAGES.length - 1, Math.max(0, current + by))), []);

  const goTo = (next: number) => {
    if (next < 0 || next >= PAGES.length) return;
    list.current?.scrollToIndex({ index: next, animated: true });
    setPage(next);
  };

  // One page is turned, however far the month is: a new list that starts at it slides in, and the month that was open
  // slides out. Scrolling the old list there fails while a swipe is still settling: the swipe wins and leaves the calendar
  // on some month on the way.
  const jumpTo = (next: number) => {
    if (next === page) return;
    if (!wide) setTurn({ count: turn.count + 1, left: page, from: page < next ? 1 : -1 });
    setPage(next);
  };

  useEffect(() => {
    if (turn.left === null) return;
    const timer = setTimeout(() => setTurn((current) => ({ ...current, left: null })), TURN_MS + 50);
    return () => clearTimeout(timer);
  }, [turn]);

  // The computer's calendar listens to them itself.
  useArrowKeys((step) => !wide && goTo(page + step));

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const position = event.nativeEvent.contentOffset.x / width;
    const nearest = Math.round(position);
    // Only once it has nearly settled, so the title doesn't flicker mid-swipe or while an arrow's scroll runs.
    if (Math.abs(position - nearest) < 0.08 && nearest !== page && nearest >= 0 && nearest < PAGES.length) setPage(nearest);
  };

  const renderMonth = ({ item }: { item: number }) => {
    const first = new Date(baseYear, baseMonth + item - MONTHS_BACK, 1, 12);
    return (
      <MonthPage
        year={first.getFullYear()}
        month={first.getMonth()}
        width={width}
        height={height}
        firstDay={firstDay}
        today={today}
        soberUntil={sober}
        soberDays={soberDays}
        days={days}
        drinkOf={drinkOf}
        onDay={openDay}
      />
    );
  };

  const tiles = (
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      <StatTile label={t("stats.daysDrank")} value={`${stats.drankDays}`} detail={`/ ${stats.knownDays}`} />
      <StatTile label={t("entry.volume")} value={formatVolume(stats.volume, lang, t)} />
      <StatTile label={t("stats.spent")} value={formatMoney(Math.round(stats.spent / 100) * 100, currency, lang)} />
    </View>
  );

  // The page of month 0, counted as the window with months does.
  const pageZero = monthIndex(baseYear, baseMonth) - MONTHS_BACK;
  const monthWindow = choosing && (
    <MonthModal value={pageZero + page} first={pageZero} last={pageZero + PAGES.length - 1} onClose={() => setChoosing(false)} onChange={(month) => jumpTo(month - pageZero)} />
  );

  if (wide) {
    return (
      <>
        <CalendarDesk
          year={shown.getFullYear()}
          month={shown.getMonth()}
          firstDay={firstDay}
          today={today}
          soberUntil={sober}
          soberDays={soberDays}
          days={days}
          drinkOf={drinkOf}
          tiles={tiles}
          onMove={move}
          onToday={() => jumpTo(MONTHS_BACK)}
          onPickMonth={() => setChoosing(true)}
        />
        {monthWindow}
      </>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ flexGrow: 1, maxHeight: MAX_SCREEN_HEIGHT, paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.md }}>
      <View style={{ height: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <LogoText size={22} />
        {page !== MONTHS_BACK && <Button title={t("dates.today")} variant="secondary" onPress={() => jumpTo(MONTHS_BACK)} style={{ minHeight: 40 }} />}
      </View>

      {/* Takes the height the rest leaves, so the whole screen fits without scrolling. */}
      <View style={{ flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: spacing.md, gap: spacing.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: spacing.lg, paddingRight: spacing.md, gap: spacing.sm }}>
          <View style={{ flex: 1, flexDirection: "row" }}>
            <Pressable
              onPress={() => setChoosing(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("dates.pickMonth")}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.xs, opacity: pressed ? 0.6 : 1 })}
            >
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: spacing.sm }}>
                <AppText variant="title" accessibilityRole="header" style={{ fontSize: 26 }}>
                  {formatMonthName(shown.getFullYear(), shown.getMonth(), lang)}
                </AppText>
                <AppText secondary>{shown.getFullYear()}</AppText>
              </View>
              <MaterialCommunityIcons name="chevron-down" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>
          <IconButton icon="chevron-left" label={t("dates.previousMonth")} plain onPress={() => goTo(page - 1)} />
          <IconButton icon="chevron-right" label={t("dates.nextMonth")} plain onPress={() => goTo(page + 1)} />
        </View>

        <View style={{ flexDirection: "row", marginHorizontal: spacing.sm, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.selected }}>
          {weekdayNames(lang, firstDay).map((name) => (
            <AppText key={name} variant="caption" secondary style={{ flex: 1, textAlign: "center", textTransform: "capitalize" }}>
              {name}
            </AppText>
          ))}
        </View>

        <View
          style={{ flexGrow: 1, minHeight: MIN_MONTH_HEIGHT, marginHorizontal: spacing.sm, overflow: "hidden" }}
          onLayout={({ nativeEvent: { layout } }) => setSize({ width: wholePixels(layout.width), height: wholePixels(layout.height) })}
        >
          {width > 0 && (
            <Animated.View key={turn.count} entering={turn.count ? turnFrom(turn.from * width) : undefined} style={{ position: "absolute", top: 0, left: 0, width, height }}>
              {turn.left !== null && (
                <View pointerEvents="none" style={{ position: "absolute", top: 0, left: -turn.from * width, width, height }}>
                  {renderMonth({ item: turn.left })}
                </View>
              )}
              <FlatList
                // Another width (rotation, a folded phone) needs every page measured again.
                key={width}
                ref={list}
                data={PAGES}
                keyExtractor={String}
                renderItem={renderMonth}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                initialScrollIndex={page}
                getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
                initialNumToRender={1}
                maxToRenderPerBatch={2}
                windowSize={3}
                onScroll={onScroll}
                scrollEventThrottle={16}
                // Outside the layout: its own height must not keep the calendar from shrinking.
                style={{ position: "absolute", top: 0, left: 0, width, height }}
              />
            </Animated.View>
          )}
        </View>
      </View>

      {tiles}
      {monthWindow}
    </ScrollView>
  );
}
