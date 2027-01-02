import { useMemo, useState } from "react";
import { Animated, PanResponder, View, type PanResponderGestureState, type ViewStyle } from "react-native";
import { useI18n } from "@/i18n/I18nProvider";
import { AppText } from "@/components/AppText";
import { IconButton } from "@/components/IconButton";

type Props = {
  title: string;
  // null: nowhere to go that way.
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  // All time: one period only, no arrows.
  single?: boolean;
};

// How far the finger goes before the row takes the gesture over from the arrows, and before a period changes.
const START = 8;
const FAR_ENOUGH = 24;
// Where the new name slides in from.
const ARRIVE = 70;

// The period's name between two arrows; swiping the row sideways does the same as the arrows.
export function PeriodRow({ title, onPrevious, onNext, single }: Props) {
  const { t } = useI18n();
  const [x] = useState(() => new Animated.Value(0));

  const pan = useMemo(() => {
    // Counted from where the row took over: in a browser `dx` can start with a leftover of the previous swipe.
    const travelled = ({ moveX, x0 }: PanResponderGestureState) => moveX - x0;
    const settle = () => Animated.spring(x, { toValue: 0, bounciness: 0, speed: 20, useNativeDriver: true }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => !single && Math.abs(dx) > START && Math.abs(dx) > Math.abs(dy),
      // Hard to pull where there is nothing.
      onPanResponderMove: (_, gesture) => {
        const dx = travelled(gesture);
        x.setValue((dx > 0 ? onPrevious : onNext) ? dx : dx / 5);
      },
      onPanResponderRelease: (_, gesture) => {
        const dx = travelled(gesture);
        const go = dx > 0 ? onPrevious : onNext;
        if (go && Math.abs(dx) > FAR_ENOUGH) {
          x.setValue(dx > 0 ? -ARRIVE : ARRIVE);
          go();
        }
        settle();
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: settle,
    });
  }, [x, single, onPrevious, onNext]);

  return (
    <View {...pan.panHandlers} style={[{ height: 40, flexDirection: "row", alignItems: "center" }, !single && ({ touchAction: "pan-y" } as ViewStyle)]}>
      {!single && <IconButton icon="chevron-left" label={t("periods.previous")} plain onPress={onPrevious ?? undefined} />}
      <View style={{ flex: 1, height: "100%", justifyContent: "center", overflow: "hidden" }}>
        <Animated.View style={{ transform: [{ translateX: x }] }}>
          <AppText variant="label" selectable={false} style={{ textAlign: "center" }}>
            {title}
          </AppText>
        </Animated.View>
      </View>
      {!single && (
        <View style={{ opacity: onNext ? 1 : 0.25 }}>
          <IconButton icon="chevron-right" label={t("periods.next")} plain onPress={onNext ?? undefined} />
        </View>
      )}
    </View>
  );
}
