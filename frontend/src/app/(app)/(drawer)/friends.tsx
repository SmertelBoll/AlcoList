import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { changes, cleanHandle, findPerson, HANDLE_MIN, useSocial, useSocialChange, type Person } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { spacing } from "@/theme/tokens";
import { formatDayTitle } from "@/utils/dates";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { HandleCard } from "@/components/HandleCard";
import { IconButton } from "@/components/IconButton";
import { PersonRow } from "@/components/PersonRow";
import { SocialPage } from "@/components/SocialPage";
import { TextField } from "@/components/TextField";
import { SettingsCard } from "@/components/settings/SettingsCard";

export default function FriendsScreen() {
  const { t, lang } = useI18n();
  const { social } = useSocial();
  const change = useSocialChange();

  const withPerson = <T extends { userId: string }>(items: T[]) => items.flatMap((item) => (social.people[item.userId] ? [{ ...item, person: social.people[item.userId] }] : []));
  const people = withPerson(social.friends);
  const received = people.filter(({ status }) => status === "received");
  const sent = people.filter(({ status }) => status === "sent");
  const friends = people.filter(({ status }) => status === "accepted").sort((a, b) => a.person.name.localeCompare(b.person.name, lang));
  const marks = withPerson(social.together)
    .filter(({ status }) => status === "received")
    .sort((a, b) => b.date.localeCompare(a.date));
  const blocked = withPerson(social.blocked.map((userId) => ({ userId })));

  const answer = (key: string, yes: () => void, no: () => void) => (
    <View key={key} style={{ flexDirection: "row", gap: spacing.sm }}>
      <IconButton icon="close" label={t("common.decline")} onPress={no} />
      <IconButton icon="check" label={t("common.accept")} onPress={yes} active />
    </View>
  );

  return (
    <SocialPage title={t("nav.friends")}>
      <HandleCard />
      <AddFriend />

      {received.length > 0 && (
        <SettingsCard title={t("friends.received")} flush>
          {received.map(({ person }) => (
            <PersonRow key={person.id} person={person}>
              {answer(person.id, () => change(() => changes.accept(person.id), t("friends.added")), () => change(() => changes.remove(person.id)))}
            </PersonRow>
          ))}
        </SettingsCard>
      )}

      {marks.length > 0 && (
        <SettingsCard title={t("together.asked")} flush>
          {marks.map(({ person, date }) => (
            <PersonRow key={`${date}-${person.id}`} person={person} detail={formatDayTitle(date, lang)}>
              {answer(date, () => change(() => changes.mark(person.id, date)), () => change(() => changes.unmark(person.id, date)))}
            </PersonRow>
          ))}
        </SettingsCard>
      )}

      <SettingsCard title={friends.length ? `${t("friends.mine")} · ${friends.length}` : t("friends.mine")} flush>
        {friends.length ? (
          friends.map(({ person }) => <PersonRow key={person.id} person={person} onPress={() => router.push({ pathname: "/friend/[id]", params: { id: person.id } })} />)
        ) : (
          <AppText secondary style={{ padding: spacing.md, textAlign: "center" }}>
            {t("friends.empty")}
          </AppText>
        )}
      </SettingsCard>

      {sent.length > 0 && (
        <SettingsCard title={t("friends.sent")} flush>
          {sent.map(({ person }) => (
            <PersonRow key={person.id} person={person}>
              <IconButton icon="close" label={t("contests.withdraw")} onPress={() => change(() => changes.remove(person.id))} />
            </PersonRow>
          ))}
        </SettingsCard>
      )}

      {blocked.length > 0 && (
        <SettingsCard title={t("friends.blocked")} flush>
          {blocked.map(({ person }) => (
            <PersonRow key={person.id} person={person}>
              <Button title={t("friends.unblock")} variant="text" onPress={() => change(() => changes.unblock(person.id))} />
            </PersonRow>
          ))}
        </SettingsCard>
      )}
    </SocialPage>
  );
}

// First who it is, then the invitation: a handle is easy to mistype.
function AddFriend() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { social } = useSocial();
  const change = useSocialChange();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);

  const find = async () => {
    setFound(null);
    if (text.length < HANDLE_MIN) return setError(t("handle.short", { count: HANDLE_MIN }));
    if (text === user?.handle) return setError(t("friends.self"));
    setBusy(true);
    try {
      setFound(await findPerson(text));
    } catch (failure) {
      setError(t(failure instanceof ApiError ? failure.code : "common.serverError"));
    }
    setBusy(false);
  };

  const invite = async (person: Person) => {
    setBusy(true);
    if (await change(() => changes.invite(person.handle), t(status === "received" ? "friends.added" : "friends.invited"))) {
      setFound(null);
      setText("");
    }
    setBusy(false);
  };

  const status = found && social.friends.find(({ userId }) => userId === found.id)?.status;
  return (
    <SettingsCard title={t("friends.add")}>
      <TextField
        label={t("friends.handle")}
        value={text}
        onChangeText={(next) => {
          setText(cleanHandle(next));
          setError(null);
          setFound(null);
        }}
        error={error ?? undefined}
        placeholder="beer_1234"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="search"
        onSubmitEditing={find}
      />
      {found ? (
        <View style={{ marginHorizontal: -spacing.md }}>
          <PersonRow person={found}>
            {status === "accepted" || status === "sent" ? (
              <AppText variant="caption" secondary>
                {t(status === "accepted" ? "friends.already" : "friends.invited")}
              </AppText>
            ) : (
              <Button title={t(status === "received" ? "common.accept" : "friends.invite")} onPress={() => invite(found)} loading={busy} />
            )}
          </PersonRow>
        </View>
      ) : (
        <Button title={t("friends.find")} icon="magnify" onPress={find} loading={busy} disabled={!text} />
      )}
    </SettingsCard>
  );
}
