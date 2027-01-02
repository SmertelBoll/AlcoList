import { View } from "react-native";
import { Stack } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { DataProvider } from "@/data/DataProvider";
import { BlockingOverlay } from "@/components/BlockingOverlay";
import { SheetProvider } from "@/components/sheet/SheetProvider";
import { Sidebar } from "@/components/DrawerContent";
import { NewAchievements } from "@/components/NewAchievements";
import { useTheme } from "@/theme/ThemeProvider";
import { PAGE_WIDTH, useWide } from "@/utils/useWide";

// Signed-in part of the app: the local data layer around everything. The screens of the menu sit at the bottom of this
// stack; nested ones (password, a friend) open on top of them, and the sliding window covers it all, the menu too. On a
// computer the menu stays open at the side.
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
                <Stack.Screen name="(drawer)" />
              </Stack>
            </View>
          </View>
        </View>
      </SheetProvider>
      <NewAchievements />
      <BlockingOverlay />
    </DataProvider>
  );
}
