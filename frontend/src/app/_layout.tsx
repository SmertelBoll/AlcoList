import { useEffect, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
// One weight at a time: the package's own index would put all of them into the site.
import { Rubik_400Regular } from "@expo-google-fonts/rubik/400Regular";
import { Rubik_500Medium } from "@expo-google-fonts/rubik/500Medium";
import { Rubik_600SemiBold } from "@expo-google-fonts/rubik/600SemiBold";
import { Bungee_400Regular } from "@expo-google-fonts/bungee/400Regular";
import { wakeServer } from "@/api/client";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { I18nProvider, deviceLanguage } from "@/i18n/I18nProvider";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { COLUMN_WIDTH } from "@/theme/tokens";
import { paintPage, startPage } from "@/utils/page";
import { useWide } from "@/utils/useWide";
import { DialogProvider } from "@/components/AppDialog";
import { ToastProvider } from "@/components/Toast";

SplashScreen.preventAutoHideAsync();
wakeServer();
startPage();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_600SemiBold, Bungee_400Regular });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Lets forms scroll the focused field above the keyboard. The app draws edge-to-edge (behind the status and
          navigation bars); said explicitly, because in Expo Go the provider can't detect it and would paint the bars solid. */}
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
      <AuthProvider>
        <UserScopedProviders ready={fontsLoaded || Boolean(fontError)}>
          <RootNavigator />
        </UserScopedProviders>
      </AuthProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

// Theme and language follow the signed-in user's settings; before sign-in, the phone's.
function UserScopedProviders({ ready, children }: { ready: boolean; children: ReactNode }) {
  const { status, user } = useAuth();
  const loading = !ready || status === "loading";

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;
  return (
    <ThemeProvider mode={user?.theme ?? "system"}>
      <I18nProvider lang={user?.language ?? deviceLanguage()}>
        <DialogProvider>
          <Column>
            <ToastProvider>{children}</ToastProvider>
          </Column>
        </DialogProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

// The whole width of a phone, and of a computer's window once signed in; otherwise a column in the middle.
function Column({ children }: { children: ReactNode }) {
  const { colors, scheme } = useTheme();
  useEffect(() => paintPage(colors.background, colors.text, scheme === "dark"), [colors.background, colors.text, scheme]);
  const { user } = useAuth();
  const whole = useWide() && Boolean(user?.onboarded && user.baseCurrency);
  if (Platform.OS !== "web") return children;
  return <View style={{ flex: 1, width: "100%", maxWidth: whole ? undefined : COLUMN_WIDTH, alignSelf: "center" }}>{children}</View>;
}

function RootNavigator() {
  const { status, user } = useAuth();
  const { colors, scheme } = useTheme();
  const signedIn = status === "signedIn";
  const onboarded = Boolean(user?.onboarded && user.baseCurrency);
  // Where a closed group sends the user. Without it the router falls back to the group itself ("/(auth)"), which
  // has no index route.
  const home = !signedIn ? "/login" : onboarded ? "/" : "/onboarding";

  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!signedIn} redirectTo={home}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded} redirectTo={home}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarded} redirectTo={home}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
