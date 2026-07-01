import { Stack } from "expo-router";

import { ThemeProvider } from "@/utils/theme-context";

export default function RootLayout() {
  return (
    <ThemeProvider>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="create-match" options={{ headerShown: false }} />
        <Stack.Screen name="toss" options={{ headerShown: false }} />
        <Stack.Screen name="scoring" options={{ headerShown: false }} />
        <Stack.Screen name="scorecard" options={{ headerShown: false }} />
        <Stack.Screen name="match-history" options={{ headerShown: false }} />
        <Stack.Screen name="match-summary" options={{ headerShown: false }} />
        <Stack.Screen name="splash_old" options={{ headerShown: false }} />
        <Stack.Screen name="home" options={{ headerShown: false }} />
        <Stack.Screen name="help-guide" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="about" options={{ headerShown: false }} />
        <Stack.Screen name="match-poster" options={{ headerShown: false }} />
        <Stack.Screen name="pdf-preview" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
