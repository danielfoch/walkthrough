import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colors } from "../lib/theme";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.canvas },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontWeight: "600" },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Walkthrough" }} />
        <Stack.Screen name="pair" options={{ title: "Connect to your dashboard" }} />
        <Stack.Screen name="new" options={{ title: "New inspection" }} />
        <Stack.Screen name="inspect/[reportId]/index" options={{ title: "The route" }} />
        <Stack.Screen name="inspect/[reportId]/stop/[key]" options={{ headerShown: false }} />
        <Stack.Screen name="inspect/[reportId]/review" options={{ title: "Upload" }} />
      </Stack>
    </>
  );
}
