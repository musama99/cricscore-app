import { router } from "expo-router";
import { useEffect, useRef } from "react";
import {
  Animated,
  ImageBackground,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function LauncherScreen() {
  const lineWidth = useRef(new Animated.Value(0)).current;
  const footerOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(lineWidth, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: false,
      }),
      Animated.timing(footerOpacity, {
        toValue: 1,
        duration: 900,
        delay: 250,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      router.replace("/home");
    }, 3000);

    return () => clearTimeout(timer);
  }, [lineWidth]);

  const progressWidth = lineWidth.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <ImageBackground
      source={require("@/assets/images/splash-screen.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <Text style={styles.subtitle}>Offline Cricket Scoring</Text>

      <View style={styles.progressTrack}>
        <Animated.View
          style={[styles.progressFill, { width: progressWidth }]}
        />
      </View>

      <Animated.Text
        style={[
          styles.footer,
          {
            opacity: footerOpacity,
          },
        ]}
      >
        CricScore © 2026 · Usama Apps Studio
      </Animated.Text>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    width: "100%",
    height: "100%",
    backgroundColor: "#020617",
  },
  progressTrack: {
    position: "absolute",
    bottom: "18%",
    alignSelf: "center",
    width: 220,
    height: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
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
    alignSelf: "center",
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    position: "absolute",
    bottom: "20%",
    alignSelf: "center",
    color: "#BBF7D0",
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: 0.3,
  },
});
