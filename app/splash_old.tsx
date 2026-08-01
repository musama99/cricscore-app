import { router } from "expo-router";
import { useEffect, useRef } from "react";
import {
  Animated,
  Image,
  ImageBackground,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SplashScreen() {
  const systemTheme = useColorScheme();
  const isDark = systemTheme === "dark";

  const theme = {
    background: isDark ? "#020617" : "#F8FAFC",
    card: isDark ? "#14532D" : "#DCFCE7",
    border: "#22C55E",
    title: isDark ? "#FFFFFF" : "#0F172A",
    subtitle: isDark ? "#86EFAC" : "#15803D",
    track: isDark ? "#1E293B" : "#E2E8F0",
    footer: isDark ? "#94A3B8" : "#64748B",
    circleOne: isDark ? "rgba(34,197,94,0.14)" : "rgba(34,197,94,0.08)",
    circleTwo: isDark ? "rgba(22,163,74,0.16)" : "rgba(22,163,74,0.10)",
  };
  const logoScale = useRef(new Animated.Value(0.75)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslate = useRef(new Animated.Value(18)).current;
  const lineWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(textTranslate, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(lineWidth, {
          toValue: 1,
          duration: 700,
          useNativeDriver: false,
        }),
      ]),
    ]).start();

    const timer = setTimeout(() => {
      router.replace("/home");
    }, 2500);

    return () => clearTimeout(timer);
  }, [lineWidth, logoOpacity, logoScale, textOpacity, textTranslate]);

  const progressWidth = lineWidth.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <ImageBackground
      source={require("@/assets/images/posters/stadium-theme.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <View style={styles.overlay} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          <Animated.View
            style={[
              styles.logoWrap,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <View
              style={[
                styles.logoCircle,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
              ]}
            >
              <Image
                source={require("@/assets/images/app-logo.png")}
                style={styles.splashLogo}
                resizeMode="contain"
              />
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.textWrap,
              {
                opacity: textOpacity,
                transform: [{ translateY: textTranslate }],
              },
            ]}
          >
            <Text style={[styles.title, { color: theme.title }]}>
              CricScore
            </Text>
            <Text style={[styles.subtitle, { color: "#BBF7D0" }]}>
              Offline Cricket Scoring
            </Text>

            <Text style={styles.tagline}>LIVE • ANALYZE • SHARE</Text>

            <View
              style={[styles.progressTrack, { backgroundColor: theme.track }]}
            >
              <Animated.View
                style={[styles.progressFill, { width: progressWidth }]}
              />
            </View>
          </Animated.View>

          <Text style={[styles.footer, { color: theme.footer }]}>
            CricScore © {new Date().getFullYear()}
          </Text>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    overflow: "hidden",
  },
  bgCircleOne: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    top: -70,
    right: -80,
  },
  bgCircleTwo: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    bottom: -60,
    left: -70,
  },
  logoWrap: {
    marginBottom: 26,
  },
  logoCircle: {
    width: 138,
    height: 138,
    borderRadius: 69,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#22C55E",
    shadowOpacity: 0.55,
    shadowRadius: 28,
    elevation: 18,
  },
  textWrap: {
    alignItems: "center",
    width: "100%",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 31,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.2,
  },
  subtitle: {
    color: "#86EFAC",
    fontSize: 15,
    fontWeight: "800",
    marginTop: 8,
    textAlign: "center",
  },
  progressTrack: {
    width: 220,
    height: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
    marginTop: 24,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#22C55E",
  },
  footer: {
    position: "absolute",
    bottom: 34,
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  splashLogo: {
    width: 108,
    height: 108,
  },
  background: {
    flex: 1,
    width: "100%",
    height: "100%",
    backgroundColor: "#020617",
  },

  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2, 6, 23, 0.45)",
  },

  tagline: {
    color: "#FFFFFF",
    opacity: 0.85,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 2.2,
    marginTop: 8,
    textAlign: "center",
  },
});
