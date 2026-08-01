import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";

type ThemeMode = "dark" | "light";
export type ThemePreference = "system" | ThemeMode;

const THEME_PREFERENCE_KEY = "CRICSCORE_THEME_PREFERENCE";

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
  preference: ThemePreference;
  isDark: boolean;
  colors: typeof darkColors;
  setThemePreference: (preference: ThemePreference) => Promise<void>;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const isThemePreference = (value: string | null): value is ThemePreference =>
  value === "system" || value === "light" || value === "dark";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemTheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    let isMounted = true;

    const restorePreference = async () => {
      try {
        const savedPreference = await AsyncStorage.getItem(
          THEME_PREFERENCE_KEY,
        );

        if (isMounted && isThemePreference(savedPreference)) {
          setPreference(savedPreference);
        }
      } catch (error) {
        console.warn("Unable to restore theme preference.", error);
      }
    };

    void restorePreference();

    return () => {
      isMounted = false;
    };
  }, []);

  const systemMode: ThemeMode = systemTheme === "dark" ? "dark" : "light";
  const mode: ThemeMode = preference === "system" ? systemMode : preference;

  const setThemePreference = useCallback(
    async (nextPreference: ThemePreference) => {
      setPreference(nextPreference);

      try {
        await AsyncStorage.setItem(THEME_PREFERENCE_KEY, nextPreference);
      } catch (error) {
        console.warn("Unable to save theme preference.", error);
      }
    },
    [],
  );

  const toggleTheme = useCallback(() => {
    void setThemePreference(mode === "dark" ? "light" : "dark");
  }, [mode, setThemePreference]);

  const value = useMemo(
    () => ({
      mode,
      preference,
      isDark: mode === "dark",
      colors: mode === "dark" ? darkColors : lightColors,
      setThemePreference,
      toggleTheme,
    }),
    [mode, preference, setThemePreference, toggleTheme],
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
