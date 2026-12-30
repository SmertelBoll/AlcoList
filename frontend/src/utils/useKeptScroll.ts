import { useCallback, useRef } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from "react-native";

// Keeps a ScrollView where the user left it while its content changes: shorter content (a month without entries) moves
// it up, and once there is enough content again it returns. Spread the result on the ScrollView.
export const useKeptScroll = () => {
  const ref = useRef<ScrollViewInstance>(null);
  const wanted = useRef(0);

  const onScroll = useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const end = Math.max(0, contentSize.height - layoutMeasurement.height);
    // At the very end with a place further down in mind: the content got shorter, the user didn't scroll.
    if (contentOffset.y >= end - 1 && wanted.current > end) return;
    wanted.current = contentOffset.y;
  }, []);

  const onContentSizeChange = useCallback(() => {
    if (wanted.current > 0) ref.current?.scrollTo({ y: wanted.current, animated: false });
  }, []);

  return { ref, onScroll, onContentSizeChange, scrollEventThrottle: 16 };
};
