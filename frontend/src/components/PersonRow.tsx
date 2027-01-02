import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import type { Person } from "@/data/social";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { isHot } from "@/utils/useWide";
import { AppText } from "./AppText";
import { Avatar } from "./Avatar";

// Someone in a list on a card: the avatar, the name, a line under it, and what can be done on the right.
export function PersonRow({ person, detail, onPress, children }: { person: Person; detail?: string; onPress?: () => void; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? "button" : undefined}
        style={(state) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingHorizontal: spacing.md, paddingVertical: 12, backgroundColor: onPress && isHot(state) ? colors.selected : "transparent" })}
      >
        <Avatar icon={person.avatar.icon} color={person.avatar.color} size={44} />
        <View style={{ flex: 1 }}>
          <AppText numberOfLines={1}>{person.name}</AppText>
          <AppText variant="caption" secondary numberOfLines={1}>
            {detail ?? `@${person.handle}`}
          </AppText>
        </View>
      </Pressable>
      {children && <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingRight: spacing.md }}>{children}</View>}
    </View>
  );
}
