import { useCallback, useRef, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

// Keeps a ScrollView exactly where it is while its content is replaced by a shorter one. Call `hold` together with the
// change: the content then stays at least as tall as what is scrolled to now, so nothing moves.
// `release` lets it be as short as it is.
export const useKeptScroll = () => {
  const needed = useRef(0);
  const [minHeight, setMinHeight] = useState(0);

  const onScroll = useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement } = nativeEvent;
    needed.current = contentOffset.y > 0 ? contentOffset.y + layoutMeasurement.height : 0;
  }, []);

  const hold = useCallback(() => setMinHeight(needed.current), []);
  const release = useCallback(() => setMinHeight(0), []);

  return { hold, release, minHeight, scrollProps: { onScroll, scrollEventThrottle: 16 } };
};
