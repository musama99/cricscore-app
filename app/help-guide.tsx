import { router } from "expo-router";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAppTheme } from "@/utils/theme-context";

const guideSections = [
  {
    title: "Getting Started",
    icon: "🏏",
    items: [
      "Tap Create New Match.",
      "Enter match name, teams, total overs and wickets.",
      "Select toss winner and choose Bat or Bowl.",
      "Add opening batters, select striker and add the opening bowler.",
    ],
  },
  {
    title: "Scoring Basics",
    icon: "🎯",
    items: [
      "Use 0–6 buttons for normal runs.",
      "Odd runs automatically change strike.",
      "The over changes automatically after 6 legal balls.",
      "Use Undo to remove the last scoring event.",
    ],
  },
  {
    title: "Extras",
    icon: "➕",
    items: [
      "Wide and No Ball do not count as legal balls.",
      "Bye and Leg Bye count as legal balls.",
      "No Ball runs from the bat go to the batter plus 1 extra.",
      "Extras are shown separately in the scorecard and reports.",
    ],
  },
  {
    title: "Wickets",
    icon: "🔴",
    items: [
      "For bowled, LBW and hit wicket, only the striker can be out.",
      "For run out, select the dismissed batter.",
      "The bowler gets wicket credit except for run out.",
      "Fall of wickets appears in the scorecard.",
    ],
  },
  {
    title: "Retired Batter",
    icon: "🟡",
    items: [
      "Retired Hurt/Injury/Illness does not add a wicket.",
      "A retired batter can return later.",
      "If the batter returns, the status changes back to not out.",
    ],
  },
  {
    title: "Innings & Target",
    icon: "🏆",
    items: [
      "Innings ends after max overs or all wickets.",
      "Second innings target is calculated automatically.",
      "Match result appears after the second innings ends.",
      "Review the scorecard before starting the next innings.",
    ],
  },
  {
    title: "Scorecard, Overs & Analytics",
    icon: "📊",
    items: [
      "Scorecard shows batting, bowling, timeline, extras and wickets.",
      "Overs tab shows over-by-over details.",
      "Analytics shows partnerships, Manhattan and Worm graphs.",
    ],
  },
  {
    title: "Match History",
    icon: "📜",
    items: [
      "Resume in-progress matches from Match History.",
      "Completed matches open Match Summary.",
      "Use search to find matches quickly.",
    ],
  },
  {
    title: "Export & Share",
    icon: "📤",
    items: [
      "Use Share Image to share a scorecard or summary.",
      "Use Save Image to save it to gallery.",
      "Use PDF Preview or Export to create professional match reports.",
    ],
  },
];

export default function HelpGuideScreen() {
  const { colors, isDark } = useAppTheme();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          hitSlop={10}
        
  accessibilityRole="button"
>
          <Text style={[styles.headerBtnText, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Help & Guide
        </Text>
        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.replace("/home")}
          accessibilityLabel="Go home"
          hitSlop={10}
        
  accessibilityRole="button"
>
          <Text style={[styles.homeText, { color: colors.text }]}>⌂</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        <View
          style={[
            styles.heroCard,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={styles.heroIcon}>📘</Text>
          <Text style={[styles.heroTitle, { color: colors.text }]}>
            How to Use CricScore
          </Text>
          <Text style={[styles.heroText, { color: colors.muted }]}>
            Quick guide for scoring, managing innings, viewing analytics and
            sharing results.
          </Text>
        </View>

        {guideSections.map((section) => (
          <View
            key={section.title}
            style={[
              styles.card,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <View
                style={[
                  styles.sectionIconBox,
                  { backgroundColor: isDark ? "#14532D" : "#DCFCE7" },
                ]}
              >
                <Text style={styles.sectionIcon}>{section.icon}</Text>
              </View>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {section.title}
              </Text>
            </View>
            {section.items.map((item, index) => (
              <View key={`${section.title}-${index}`} style={styles.guideRow}>
                <Text style={[styles.bullet, { color: colors.primaryLight }]}>
                  •
                </Text>
                <Text style={[styles.guideText, { color: colors.muted }]}>
                  {item}
                </Text>
              </View>
            ))}
          </View>
        ))}

        <View
          style={[
            styles.tipCard,
            {
              backgroundColor: isDark ? "#14532D" : "#DCFCE7",
              borderColor: colors.primaryLight,
            },
          ]}
        >
          <Text
            style={[styles.tipTitle, { color: isDark ? "#FFFFFF" : "#14532D" }]}
          >
            Pro Tip
          </Text>
          <Text
            style={[styles.tipText, { color: isDark ? "#DCFCE7" : "#166534" }]}
          >
            Always review the scorecard after each innings before starting the
            next innings.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
  headerBtnText: { fontSize: 30, fontWeight: "900", marginTop: -3 },
  homeText: { fontSize: 20, fontWeight: "900" },
  headerTitle: { fontSize: 20, fontWeight: "900" },
  container: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    padding: 14,
    paddingBottom: 30,
  },
  heroCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    alignItems: "center",
    marginBottom: 14,
  },
  heroIcon: { fontSize: 42, marginBottom: 8 },
  heroTitle: { fontSize: 24, fontWeight: "900", textAlign: "center" },
  heroText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
  },
  card: { borderRadius: 18, padding: 14, borderWidth: 1, marginBottom: 12 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  sectionIcon: { fontSize: 20 },
  sectionTitle: { fontSize: 16, fontWeight: "900", flex: 1 },
  guideRow: { flexDirection: "row", alignItems: "flex-start", marginTop: 6 },
  bullet: { fontSize: 18, fontWeight: "900", marginRight: 8, marginTop: -2 },
  guideText: { flex: 1, fontSize: 13, fontWeight: "700", lineHeight: 19 },
  tipCard: { borderRadius: 18, padding: 16, borderWidth: 1, marginTop: 4 },
  tipTitle: { fontSize: 16, fontWeight: "900" },
  tipText: { fontSize: 13, fontWeight: "800", marginTop: 6, lineHeight: 19 },
});
