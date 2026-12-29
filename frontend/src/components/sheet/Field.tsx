import { useState, type ReactNode } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fontSize, fonts, radius, spacing } from "@/theme/tokens";
import { AppText } from "../AppText";

// A field of the entry form: its name in small letters over the value, the unit or currency on the right.
export function Field({
  label,
  error,
  trailing,
  onFocus,
  onBlur,
  ...input
}: Omit<TextInputProps, "style"> & { label: string; error?: boolean; trailing?: ReactNode }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        minHeight: 60,
        paddingRight: trailing ? spacing.sm : 0,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: error ? colors.danger : focused ? colors.mark : colors.selected,
      }}
    >
      <View style={{ flex: 1 }}>
        <AppText
          variant="caption"
          color={error ? colors.danger : colors.textSecondary}
          numberOfLines={1}
          style={{ position: "absolute", top: 6, left: spacing.md, right: spacing.xs, fontSize: 12 }}
        >
          {label}
        </AppText>
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={{
            minHeight: 57,
            paddingTop: 22,
            paddingBottom: 6,
            paddingHorizontal: spacing.md,
            color: colors.text,
            fontFamily: fonts.regular,
            fontSize: fontSize.body,
          }}
        />
      </View>
      {trailing}
    </View>
  );
}

// "ml", "₴": what the number next to it is in.
export function UnitChip({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ minWidth: 40, height: 40, paddingHorizontal: spacing.sm, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.tonal }}>
      <AppText variant="label">{text}</AppText>
    </View>
  );
}
