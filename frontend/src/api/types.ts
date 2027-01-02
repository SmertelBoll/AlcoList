import type { ThemeMode } from "@/theme/ThemeProvider";

export type Period = "day" | "week" | "month" | "year";

// Mirrors backend/models/user.js.
export type UserSettings = {
  // 0 = Sunday ... 6 = Saturday
  firstDayOfWeek: number;
  // Missing in a user kept on the device from before friends: shared.
  shareWithFriends?: boolean;
};

export type User = {
  id: string;
  email: string;
  name: string;
  // What friends find the user by, without "@". Missing until the server is first reached after the update.
  handle?: string;
  avatar: { icon: string; color: string };
  baseCurrency: string | null;
  language: string;
  theme: ThemeMode;
  onboarded: boolean;
  settings: UserSettings;
  dataEpoch: number;
  hasPassword: boolean;
  hasGoogle: boolean;
  createdAt: string;
};

export type UserPatch = Partial<Pick<User, "name" | "avatar" | "baseCurrency" | "language" | "theme" | "onboarded">> & {
  settings?: Partial<UserSettings>;
};

export type AuthPayload = {
  user: User;
  sessionId: string;
  accessToken: string;
  refreshToken: string;
};

export type DeviceInfo = {
  deviceId: string;
  deviceName: string;
  platform: "ios" | "android" | "web" | "other";
  appVersion: string;
};

export type Language = { code: string; name: string; nativeName: string };
