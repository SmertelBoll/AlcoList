import { View } from "react-native";
import type { Companion } from "@/data/social";
import { useTheme } from "@/theme/ThemeProvider";
import { Avatar } from "./Avatar";

const SHOWN = 3;

// Small round pictures over each other: who this day was drunk with. A faint one hasn't agreed yet.
export function Companions({ people, size }: { people: Companion[]; size: number }) {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" style={{ flexDirection: "row" }}>
      {people.slice(0, SHOWN).map(({ person, status }, index) => (
        <View key={person.id} style={{ marginLeft: index ? -size * 0.4 : 0, borderRadius: size, borderWidth: 1.5, borderColor: colors.surface, backgroundColor: colors.surface }}>
          <View style={{ opacity: status === "sent" ? 0.45 : 1 }}>
            <Avatar icon={person.avatar.icon} color={person.avatar.color} size={size} />
          </View>
        </View>
      ))}
    </View>
  );
}
