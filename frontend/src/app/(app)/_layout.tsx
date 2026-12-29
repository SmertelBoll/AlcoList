import { Stack } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { DataProvider } from "@/data/DataProvider";
import { BlockingOverlay } from "@/components/BlockingOverlay";
import { SheetProvider } from "@/components/sheet/SheetProvider";
import { useTheme } from "@/theme/ThemeProvider";

// Signed-in part of the app: the local data layer around everything. The three tabs sit at the bottom of this stack;
// nested screens (password, sessions) open on top of them, and the sliding window covers it all, the tab bar too.
export default function AppLayout() {
  const { colors } = useTheme();
  const { user } = useAuth();
  if (!user) return null;

  return (
    <DataProvider user={user}>
      <SheetProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </SheetProvider>
      <BlockingOverlay />
    </DataProvider>
  );
}
