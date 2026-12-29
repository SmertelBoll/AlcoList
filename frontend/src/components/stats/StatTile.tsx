import { View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { AppText } from "../AppText";

// One number with its name.
export function StatTile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  const { colors } = useTheme();
  return (
    <View accessible style={{ flex: 1, justifyContent: "space-between", gap: spacing.xs, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface }}>
      <AppText variant="caption" secondary numberOfLines={2}>
        {label}
      </AppText>
      <AppText variant="heading" numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {detail ? <AppText secondary>{` ${detail}`}</AppText> : null}
      </AppText>
    </View>
  );
}
