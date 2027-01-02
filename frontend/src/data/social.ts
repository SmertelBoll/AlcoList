import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { ApiError, api } from "@/api/client";
import { useToast } from "@/components/Toast";
import { useI18n } from "@/i18n/I18nProvider";
import { readJson, writeJson } from "@/storage/json";
import { storage } from "@/storage/storage";
import { todayLocal } from "@/utils/dates";
import type { Drink, Entry } from "./types";

// Friends, battles and days drunk together. Unlike the calendar they live on the server: the last answer is kept on the
// device and shown without internet, but changes need it. Every change is answered with the whole of it.

export type Person = { id: string; name: string; avatar: { icon: string; color: string }; handle: string };
// sent: waits for the other one; received: waits for this user.
export type Side = "accepted" | "sent" | "received";
export type ContestKind = "most" | "least" | "sober" | "drinking";
export type ContestMember = { userId: string; status: "invited" | "accepted"; score: number; unknown: number; out: string | null };
export type Contest = {
  id: string;
  kind: ContestKind;
  creatorId: string;
  members: ContestMember[];
  until: string | null;
  days: number | null;
  stake: string;
  // deciding: the time is over, late entries may still arrive.
  state: "pending" | "active" | "deciding" | "finished" | "cancelled";
  start: string | null;
  end: string | null;
  winners: string[];
};
export type Social = {
  people: Record<string, Person>;
  friends: { userId: string; status: Side }[];
  blocked: string[];
  together: { userId: string; date: string; status: Side }[];
  contests: Contest[];
  wins: number;
};
export type FriendCalendar = { entries: Entry[]; drinks: Drink[]; soberDays: string[] };

const KEY = "social";
const REFRESH_MS = 2 * 60 * 1000;
const EMPTY: Social = { people: {}, friends: [], blocked: [], together: [], contests: [], wins: 0 };

type State = { owner: string | null; data: Social | null; error: string | null };
let state: State = { owner: null, data: null, error: null };
// Counts changes, so an answer asked for before one of them doesn't undo it on the screen.
let version = 0;
const listeners = new Set<() => void>();

const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
};
const keep = (owner: string, data: Social) => {
  set({ data, error: null });
  writeJson(KEY, { owner, data });
};

const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : "common.serverError");

export const loadSocial = async () => {
  const { owner } = state;
  if (!owner) return;
  const asked = version;
  try {
    const data = await api.get<Social>("/social");
    if (state.owner === owner && version === asked) keep(owner, data);
  } catch (error) {
    if (state.owner === owner) set({ error: codeOf(error) });
  }
};

// Runs while someone is signed in. Returns what stops it.
export const startSocial = (owner: string) => {
  set({ owner, data: null, error: null });
  readJson<{ owner: string; data: Social }>(KEY).then((kept) => {
    if (kept?.owner === owner && state.owner === owner && !state.data) set({ data: kept.data });
  });
  loadSocial();
  const timer = setInterval(() => AppState.currentState === "active" && loadSocial(), REFRESH_MS);
  const foreground = AppState.addEventListener("change", (next) => {
    if (next === "active") loadSocial();
  });
  return () => {
    clearInterval(timer);
    foreground.remove();
    set({ owner: null, data: null, error: null });
  };
};

export const forgetSocial = () => storage.remove(KEY);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const useSocialState = () => useSyncExternalStore(subscribe, () => state);

export const useSocial = () => {
  const { data, error } = useSocialState();
  return { social: data ?? EMPTY, loaded: data !== null, error };
};

// How many invitations wait for an answer, by the screen they are on.
export const useWaiting = () => {
  const { owner, data } = useSocialState();
  return useMemo(() => {
    const { friends, together, contests } = data ?? EMPTY;
    const received = (items: { status: Side }[]) => items.filter(({ status }) => status === "received").length;
    return {
      friends: received(friends) + received(together),
      contests: contests.filter(({ members }) => members.some(({ userId, status }) => userId === owner && status === "invited")).length,
    };
  }, [owner, data]);
};

export const useFriends = () => {
  const { social } = useSocial();
  return useMemo(() => social.friends.filter(({ status }) => status === "accepted").flatMap(({ userId }) => social.people[userId] ?? []), [social]);
};

export type Companion = { person: Person; status: Side };

// Who was there, by day. A mark the other one hasn't agreed to yet is there too; theirs only once this user agrees.
export const useTogetherDays = (withId?: string) => {
  const { social } = useSocial();
  return useMemo(() => {
    const days = new Map<string, Companion[]>();
    for (const { userId, date, status } of social.together) {
      const person = social.people[userId];
      if (!person || status === "received" || (withId && userId !== withId)) continue;
      days.set(date, [...(days.get(date) ?? []), { person, status }]);
    }
    return days;
  }, [social, withId]);
};

// Every change. Resolves to whether it went through; what went wrong is shown.
export const useSocialChange = () => {
  const toast = useToast();
  const { t } = useI18n();
  return async (send: () => Promise<Social>, done?: string) => {
    const { owner } = state;
    version += 1;
    try {
      const data = await send();
      version += 1;
      if (owner && state.owner === owner) keep(owner, data);
      if (done) toast.show(done);
      return true;
    } catch (error) {
      toast.show(t(codeOf(error)), { kind: "error" });
      // It may have changed on the other side: an invitation withdrawn, a contest over.
      loadSocial();
      return false;
    }
  };
};

export type NewContest = { kind: ContestKind; friends: string[]; until: string | null; days: number | null; stake: string };

export const changes = {
  invite: (handle: string) => api.post<Social>("/friends", { handle }),
  accept: (userId: string) => api.post<Social>(`/friends/${userId}/accept`, {}),
  remove: (userId: string) => api.del<Social>(`/friends/${userId}`),
  block: (userId: string) => api.post<Social>("/blocks", { userId }),
  unblock: (userId: string) => api.del<Social>(`/blocks/${userId}`),
  mark: (userId: string, date: string) => api.post<Social>("/together", { userId, date }),
  unmark: (userId: string, date: string) => api.del<Social>(`/together/${date}/${userId}`),
  createContest: (contest: NewContest) => api.post<Social>("/contests", { ...contest, today: todayLocal() }),
  acceptContest: (id: string) => api.post<Social>(`/contests/${id}/accept`, { today: todayLocal() }),
  quitContest: (id: string) => api.del<Social>(`/contests/${id}`),
};

export const findPerson = async (handle: string) => (await api.get<{ person: Person }>(`/people/${encodeURIComponent(handle)}`)).person;

// Handles are small letters, digits and "_": capitals turn small while typing, the rest isn't taken.
export const HANDLE_MIN = 5;
export const HANDLE_MAX = 20;
export const cleanHandle = (text: string) => text.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, HANDLE_MAX);

// Opened ones are shown again at once while a fresh copy loads. Until the app is closed.
const calendars = new Map<string, FriendCalendar>();

export const useFriendCalendar = (userId: string) => {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ userId: string; calendar: FriendCalendar | null; error: string | null }>({ userId, calendar: calendars.get(userId) ?? null, error: null });
  useEffect(() => {
    let cancelled = false;
    api.get<FriendCalendar>(`/friends/${userId}/calendar`).then(
      (calendar) => {
        calendars.set(userId, calendar);
        if (!cancelled) setResult({ userId, calendar, error: null });
      },
      (error) => {
        const code = codeOf(error);
        // No longer shared: the copy goes too.
        if (error instanceof ApiError && error.status === 403) calendars.delete(userId);
        if (!cancelled) setResult({ userId, calendar: calendars.get(userId) ?? null, error: code });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);
  const current = result.userId === userId ? result : { calendar: null, error: null };
  return { calendar: current.calendar, error: current.error, retry: () => setAttempt((count) => count + 1) };
};
