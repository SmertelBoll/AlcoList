import { useState } from "react";
import { Pressable, View } from "react-native";
import { changes, useFriends, useSocial, useSocialChange } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { AppText } from "../AppText";
import { Avatar } from "../Avatar";

// Friends this day was drunk with: a tap marks one, and both calendars show it once the other one agrees.
export function TogetherRow({ date, drank }: { date: string; drank: boolean }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { social } = useSocial();
  const friends = useFriends();
  const change = useSocialChange();
  const [busy, setBusy] = useState(false);

  const marks = new Map(social.together.filter((mark) => mark.date === date).map((mark) => [mark.userId, mark.status]));
  // Someone who is no longer a friend stays on the days already drunk together.
  const former = [...marks.keys()].filter((id) => !friends.some((friend) => friend.id === id)).flatMap((id) => social.people[id] ?? []);
  const people = drank ? [...friends, ...former] : [...friends, ...former].filter(({ id }) => marks.has(id));
  if (!people.length) return null;

  const toggle = async (id: string) => {
    const status = marks.get(id);
    setBusy(true);
    await change(() => (status === "accepted" || status === "sent" ? changes.unmark(id, date) : changes.mark(id, date)));
    setBusy(false);
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="caption" secondary style={{ textAlign: "center" }}>
        {t("together.title")}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.sm }}>
        {people.map((person) => {
          const status = marks.get(person.id);
          const chosen = status === "accepted" || status === "sent";
          const note = status === "sent" ? t("together.waiting") : status === "received" ? t("together.confirm") : null;
          return (
            <Pressable
              key={person.id}
              onPress={() => toggle(person.id)}
              disabled={busy}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: chosen }}
              accessibilityLabel={[person.name, note].filter(Boolean).join(", ")}
              style={({ pressed }) => ({
                maxWidth: "100%",
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                padding: spacing.xs,
                paddingRight: 12,
                borderRadius: radius.pill,
                borderWidth: 1.5,
                borderColor: chosen ? colors.mark : "transparent",
                backgroundColor: pressed ? colors.selected : colors.tonal,
              })}
            >
              <Avatar icon={person.avatar.icon} color={person.avatar.color} size={30} />
              <View style={{ flexShrink: 1 }}>
                <AppText variant="label" numberOfLines={1}>
                  {person.name}
                </AppText>
                {note && (
                  <AppText variant="caption" secondary>
                    {note}
                  </AppText>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
