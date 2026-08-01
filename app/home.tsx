import { useAppTheme } from "@/utils/theme-context";
import { router } from "expo-router";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const CHIPS = ["Offline", "Live Score", "History", "Poster", "Export"];

const ACTIONS = [
  {
    label: "Create New Match",
    hint: "Start scoring a fresh match",
    emoji: "🏏",
    accent: "#16A34A",
    route: "/create-match",
  },
  {
    label: "Match History",
    hint: "Resume or view past matches",
    emoji: "📋",
    accent: "#0284C7",
    route: "/match-history",
  },
  {
    label: "Quick Toss",
    hint: "Decide who bats or bowls first",
    emoji: "🪙",
    accent: "#D97706",
    route: "/toss",
  },
  {
    label: "Settings",
    hint: "Appearance, help and app options",
    emoji: "⚙️",
    accent: "#6366F1",
    route: "/settings",
  },
];

export default function HomeScreen() {
  const { colors, isDark } = useAppTheme();

  const heroBg = isDark ? "#0F172A" : "#FFFFFF";
  const heroBorder = isDark ? "#1E293B" : "#E2E8F0";
  const badgeBg = isDark ? "#16A34A22" : "#DCFCE7";
  const badgeBorder = isDark ? "#166534" : "#86EFAC";
  const divider = isDark ? "#1E293B" : "#F1F5F9";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { backgroundColor: colors.background },
        ]}
      >
        <View style={styles.topContent}>
          {/* ─── Brand Hero ─── */}
          <View
            style={[
              styles.hero,
              { backgroundColor: heroBg, borderColor: heroBorder },
            ]}
          >
            {/* Top accent bar */}
            <View style={styles.accentBar} />

            <View style={styles.heroBody}>
              {/* Logo */}
              <View
                style={[
                  styles.logoWrap,
                  {
                    backgroundColor: isDark ? "#0D1F0D" : "#F0FDF4",
                    borderColor: "#16A34A",
                  },
                ]}
              >
                <Image
                  source={require("@/assets/images/app-logo.png")}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>

              {/* App name */}
              <Text style={styles.appName}>
                <Text style={{ color: isDark ? "#F8FAFC" : "#0F172A" }}>
                  Cric
                </Text>
                <Text style={{ color: "#16A34A" }}>Score</Text>
              </Text>

              {/* Tagline */}
              <Text style={[styles.tagline, { color: colors.muted }]}>
                Professional Offline Cricket Scoring
              </Text>

              {/* Feature headline */}
              <Text style={[styles.featureHeadline, { color: colors.muted }]}>
                Toss & decide · Score live · Save scorecards {"\n"}Match History
                · Generate posters · Export PDFs
              </Text>

              {/* Feature chips */}
              <View style={styles.chipRow}>
                {CHIPS.map((c) => (
                  <View
                    key={c}
                    style={[
                      styles.chip,
                      { backgroundColor: badgeBg, borderColor: badgeBorder },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: colors.primary }]}>
                      {c}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* ─── Action Cards ─── */}
          <View
            style={[
              styles.actionCard,
              { backgroundColor: heroBg, borderColor: heroBorder },
            ]}
          >
            {ACTIONS.map((action, index) => (
              <View key={action.label}>
                <TouchableOpacity
                  style={styles.actionRow}
                  onPress={() => router.push(action.route as any)}
                  activeOpacity={0.6}
                
  accessibilityRole="button"
>
                  {/* Icon bubble */}
                  <View
                    style={[
                      styles.iconBubble,
                      { backgroundColor: action.accent },
                    ]}
                  >
                    <Text style={styles.actionEmoji}>{action.emoji}</Text>
                  </View>

                  {/* Text */}
                  <View style={styles.actionText}>
                    <Text style={[styles.actionLabel, { color: colors.text }]}>
                      {action.label}
                    </Text>
                    <Text style={[styles.actionHint, { color: colors.muted }]}>
                      {action.hint}
                    </Text>
                  </View>

                  {/* Arrow */}
                  <View
                    style={[
                      styles.arrowWrap,
                      { backgroundColor: action.accent + "18" },
                    ]}
                  >
                    <Text style={[styles.arrow, { color: action.accent }]}>
                      ›
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Divider — skip after last */}
                {index < ACTIONS.length - 1 && (
                  <View
                    style={[styles.divider, { backgroundColor: divider }]}
                  />
                )}
              </View>
            ))}
          </View>
        </View>

        {/* ─── Footer ─── */}
        <Text style={[styles.footer, { color: colors.muted }]}>
          CricScore © {new Date().getFullYear()} · Usama Apps Studio
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    justifyContent: "space-between",
  },

  /* Top content group */
  topContent: {
    gap: 10,
    justifyContent: "center",
    flex: 1,
  },

  /* Hero */
  hero: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
  },
  accentBar: {
    height: 4,
    backgroundColor: "#16A34A",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  heroBody: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 22,
  },
  logoWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    marginBottom: 14,
  },
  logo: {
    width: 62,
    height: 62,
  },
  appName: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 0.4,
    marginBottom: 5,
  },
  tagline: {
    fontSize: 13,
    fontWeight: "500",
    letterSpacing: 0.2,
    marginBottom: 8,
    textAlign: "center",
  },
  featureHeadline: {
    fontSize: 12,
    fontWeight: "400",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 16,
    opacity: 0.85,
  },
  chipRow: {
    flexDirection: "row",
    gap: 5,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.1,
  },

  /* Action card */
  actionCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 13,
  },
  iconBubble: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  actionEmoji: {
    fontSize: 22,
  },
  actionText: {
    flex: 1,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: "700",
  },
  actionHint: {
    fontSize: 12,
    fontWeight: "400",
    marginTop: 1,
  },
  arrowWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  arrow: {
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 24,
  },
  divider: {
    height: 1,
    marginHorizontal: 16,
  },

  /* Footer */
  footer: {
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
    marginTop: 6,
    opacity: 0.7,
  },
});
