import { router } from "expo-router";
import { useEffect, useRef } from "react";
import {
  Animated,
  ImageBackground,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

export default function LauncherScreen() {
  const lineWidth = useRef(new Animated.Value(0)).current;
  const footerOpacity = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const progressBarWidth = Math.min(Math.max(width * 0.62, 200), 280);

  useEffect(() => {
    const animation = Animated.parallel([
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
    ]);

    animation.start();

    const timer = setTimeout(() => {
      router.replace("/home");
    }, 3000);

    return () => {
      clearTimeout(timer);
      animation.stop();
    };
  }, [footerOpacity, lineWidth]);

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
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <View style={styles.content}>
          <View
            style={[
              styles.bottomContent,
              {
                paddingBottom: insets.bottom + 20,
              },
            ]}
          >
            <Text style={styles.subtitle}>Offline Cricket Scoring</Text>

            <View
              style={[
                styles.progressTrack,
                {
                  width: progressBarWidth,
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width: progressWidth,
                  },
                ]}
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
              CricScore © {new Date().getFullYear()} · Usama Apps Studio
            </Animated.Text>
          </View>
        </View>
      </SafeAreaView>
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
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: "flex-end",
  },
  bottomContent: {
    width: "100%",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  subtitle: {
    marginBottom: 12,
    color: "#BBF7D0",
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: 0.3,
  },
  progressTrack: {
    height: 8,
    marginBottom: 24,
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
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
});
