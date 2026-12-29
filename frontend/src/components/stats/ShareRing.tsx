import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "../AppText";

const SIZE = 132;
const STROKE = 13;

// The share of days with alcohol, as a ring with the number in it.
export function ShareRing({ share, label }: { share: number; label: string }) {
  const { colors } = useTheme();
  const r = (SIZE - STROKE) / 2;
  const length = 2 * Math.PI * r;
  return (
    <View accessible accessibilityLabel={`${label}: ${share}%`} style={{ width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" }}>
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} fill="none" stroke={colors.tonal} strokeWidth={STROKE} />
        {share > 0 && (
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={r}
            fill="none"
            stroke={colors.chart}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={[(length * share) / 100, length]}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        )}
      </Svg>
      <AppText variant="display">{share}%</AppText>
    </View>
  );
}
