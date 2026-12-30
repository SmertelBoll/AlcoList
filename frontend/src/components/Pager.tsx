import { useEffect, useMemo, type ReactNode } from "react";
import { PanResponder, View, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";

const SETTLE_MS = 260;
// How far the finger goes before it's a swipe and not a tap.
const START = 8;
// A quick flick (px per ms) turns the page however short it is; a slow drag, from half of the page.
const FLICK = 0.25;

type Props = { page: number; count: number; width: number; height: number; renderPage: (page: number) => ReactNode; onPage: (page: number) => void };

// Pages turned with a finger, one at a time; only the open one and its neighbours exist. Not a scrolling list: iPhone's
// browser "settles" such a list again whenever pages are added or removed, and ran through it to its very beginning.
export function Pager({ page, count, width, height, renderPage, onPage }: Props) {
  // The page in view; between two of them while they move.
  const position = useSharedValue(page);
  // Where it is going, or stands.
  const goal = useSharedValue(page);
  // Where the finger took hold.
  const from = useSharedValue(page);

  // Turned from outside: the arrows.
  useEffect(() => {
    if (goal.get() === page) return;
    goal.set(page);
    // Pressed faster than the pages move: the last turn is seen.
    const behind = position.get() - page;
    if (Math.abs(behind) > 1) position.set(page + Math.sign(behind));
    position.set(withTiming(page, { duration: SETTLE_MS, easing: Easing.out(Easing.cubic) }));
  }, [page, position, goal]);

  const pan = useMemo(() => {
    const settle = (next: number) => {
      const changed = next !== goal.get();
      goal.set(next);
      position.set(withTiming(next, { duration: SETTLE_MS, easing: Easing.out(Easing.cubic) }));
      if (changed) onPage(next);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy, numberActiveTouches }) => numberActiveTouches < 2 && Math.abs(dx) > START && Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: () => {
        // Also stops pages that are still moving, right under the finger.
        from.set(position.get());
        position.set(from.get());
      },
      // Counted from where the swipe began: in a browser `dx` can start with a leftover of the previous one.
      onPanResponderMove: (_, { moveX, x0 }) => {
        const wanted = from.get() - (moveX - x0) / width;
        position.set(Math.max(0, goal.get() - 1, Math.min(count - 1, goal.get() + 1, wanted)));
      },
      onPanResponderRelease: (_, { moveX, x0, vx }) => {
        const pulled = position.get() - goal.get();
        const way = -Math.sign(moveX - x0);
        const flicked = Math.abs(vx) > FLICK && -Math.sign(vx) === way;
        const step = flicked ? way : Math.abs(pulled) > 0.5 ? Math.sign(pulled) : 0;
        settle(Math.max(0, Math.min(count - 1, goal.get() + step)));
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () => settle(goal.get()),
    });
  }, [count, width, onPage, position, goal, from]);

  return (
    // The browser keeps only the vertical scrolling of the screen for itself.
    <View {...pan.panHandlers} style={[{ width, height, overflow: "hidden" }, { touchAction: "pan-y" } as ViewStyle]}>
      {[page - 1, page, page + 1]
        .filter((index) => index >= 0 && index < count)
        .map((index) => (
          <Page key={index} index={index} position={position} width={width} hidden={index !== page}>
            {renderPage(index)}
          </Page>
        ))}
    </View>
  );
}

function Page({ index, position, width, hidden, children }: { index: number; position: SharedValue<number>; width: number; hidden: boolean; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (index - position.get()) * width }] }));
  return (
    <Animated.View aria-hidden={hidden} style={[{ position: "absolute", top: 0, left: 0, width }, style]}>
      {children}
    </Animated.View>
  );
}
