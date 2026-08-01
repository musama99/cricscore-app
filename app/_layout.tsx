import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { ThemeProvider, useAppTheme } from "@/utils/theme-context";

function AppNavigator() {
  const { isDark } = useAppTheme();

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />

      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="create-match" />
        <Stack.Screen name="toss" />
        <Stack.Screen name="scoring" />
        <Stack.Screen name="scorecard" />
        <Stack.Screen name="match-history" />
        <Stack.Screen name="match-summary" />
        <Stack.Screen name="splash_old" />
        <Stack.Screen name="home" />
        <Stack.Screen name="help-guide" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="about" />
        <Stack.Screen name="match-poster" />
        <Stack.Screen name="pdf-preview" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AppNavigator />
    </ThemeProvider>
  );
}
