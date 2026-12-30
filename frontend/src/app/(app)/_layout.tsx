import { View } from "react-native";
import { Stack } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { DataProvider } from "@/data/DataProvider";
import { BlockingOverlay } from "@/components/BlockingOverlay";
import { SheetProvider } from "@/components/sheet/SheetProvider";
import { Sidebar } from "@/components/Sidebar";
import { useTheme } from "@/theme/ThemeProvider";
import { PAGE_WIDTH, useWide } from "@/utils/useWide";

// Signed-in part of the app: the local data layer around everything. The three tabs sit at the bottom of this stack;
// nested screens (password, sessions) open on top of them, and the sliding window covers it all, the tab bar too. On a
// computer a menu at the side takes the tab bar's place.
export default function AppLayout() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const wide = useWide();
  if (!user) return null;

  return (
    <DataProvider user={user}>
      <SheetProvider>
        <View style={{ flex: 1, flexDirection: "row", backgroundColor: colors.background }}>
          {wide && <Sidebar />}
          <View style={{ flex: 1, alignItems: "center" }}>
            {/* A screen sliding in must not show beside this. */}
            <View style={{ flex: 1, width: "100%", maxWidth: wide ? PAGE_WIDTH : undefined, overflow: "hidden" }}>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
                <Stack.Screen name="(tabs)" />
              </Stack>
            </View>
          </View>
        </View>
      </SheetProvider>
      <BlockingOverlay />
    </DataProvider>
  );
}
