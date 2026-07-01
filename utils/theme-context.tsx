import React, { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

type ThemeMode = "dark" | "light";

const darkColors = {
  background: "#020617",
  screen: "#0F172A",
  card: "#1E293B",
  border: "#334155",
  text: "#FFFFFF",
  muted: "#94A3B8",
  primary: "#16A34A",
  primaryLight: "#22C55E",
  danger: "#DC2626",
  warning: "#FACC15",
};

const lightColors = {
  background: "#F8FAFC",
  screen: "#FFFFFF",
  card: "#FFFFFF",
  border: "#E2E8F0",
  text: "#0F172A",
  muted: "#64748B",
  primary: "#16A34A",
  primaryLight: "#22C55E",
  danger: "#DC2626",
  warning: "#CA8A04",
};

type ThemeContextValue = {
  mode: ThemeMode;
  isDark: boolean;
  colors: typeof darkColors;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemTheme = useColorScheme();

  const defaultMode: ThemeMode = systemTheme === "dark" ? "dark" : "light";

  const [manualMode, setManualMode] = useState<ThemeMode | null>(null);

  const mode = manualMode || defaultMode;

  const toggleTheme = () => {
    setManualMode(mode === "dark" ? "light" : "dark");
  };

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === "dark",
      colors: mode === "dark" ? darkColors : lightColors,
      toggleTheme,
    }),
    [mode],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useAppTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useAppTheme must be used inside ThemeProvider");
  }

  return context;
}
