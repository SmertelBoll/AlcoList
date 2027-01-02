import { View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";

// How many things wait for an answer. Nothing for zero.
export function Badge({ count }: { count: number }) {
  const { colors } = useTheme();
  if (!count) return null;
  return (
    <View style={{ minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger }}>
      <AppText variant="caption" allowFontScaling={false} color={colors.onDanger} style={{ fontSize: 12, lineHeight: 16 }}>
        {count > 99 ? "99+" : count}
      </AppText>
    </View>
  );
}
