import { useRef, type ComponentRef } from "react";
import { View } from "react-native";
import { Drawer } from "expo-router/drawer";
import { useTheme } from "@/theme/ThemeProvider";
import { useWide } from "@/utils/useWide";
import { BottomMenu } from "@/components/BottomMenu";
import { DrawerContent } from "@/components/DrawerContent";

// The calendar is where the app opens, and Back returns to it.
export const unstable_settings = { anchor: "index" };

// Top-level screens with the side menu and, on a phone, the main ones at the bottom. Each screen draws its own header.
export default function DrawerLayout() {
  const { colors } = useTheme();
  const wide = useWide();
  const area = useRef<ComponentRef<typeof View>>(null);
  return (
    <View ref={area} style={{ flex: 1 }}>
      <Drawer
        backBehavior="initialRoute"
        drawerContent={(props) => (wide ? null : <DrawerContent {...props} swipeArea={area} />)}
        screenOptions={{
          headerShown: false,
          swipeEnabled: !wide,
          drawerStyle: { backgroundColor: colors.surface },
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        <Drawer.Screen name="index" />
        <Drawer.Screen name="stats" />
        <Drawer.Screen name="friends" />
        <Drawer.Screen name="contests" />
        <Drawer.Screen name="achievements" />
        <Drawer.Screen name="profile" />
      </Drawer>
      {!wide && <BottomMenu />}
    </View>
  );
}
