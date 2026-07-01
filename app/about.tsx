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

import { useAppTheme } from "@/utils/theme-context";

export default function AboutScreen() {
  const { colors, isDark } = useAppTheme();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.back()}
        >
          <Text style={[styles.headerBtnText, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>

        <Text style={[styles.title, { color: colors.text }]}>About</Text>

        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.replace("/home")}
        >
          <Text style={[styles.homeText, { color: colors.text }]}>⌂</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.heroCard,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.logoCircle,
              {
                backgroundColor: isDark ? "#14532D" : "#DCFCE7",
                borderColor: colors.primaryLight,
              },
            ]}
          >
            <Image
              source={require("@/assets/images/app-logo.png")}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>

          <Text style={[styles.appName, { color: colors.text }]}>
            CricScore
          </Text>
          <Text style={[styles.tagline, { color: colors.primaryLight }]}>
            Offline Cricket Scoring
          </Text>

          <Text style={[styles.description, { color: colors.muted }]}>
            CricScore helps you score local cricket matches offline, track
            innings, view scorecards, analyze partnerships and share match
            results.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Key Features
          </Text>

          {[
            "Live ball-by-ball scoring",
            "Scorecard, overs and analytics tabs",
            "Partnerships, Manhattan and Worm graphs",
            "Match history with search",
            "Share and save scorecard images",
            "Dark and light theme support",
            "Works offline",
          ].map((item) => (
            <View key={item} style={styles.featureRow}>
              <Text style={[styles.bullet, { color: colors.primaryLight }]}>
                •
              </Text>
              <Text style={[styles.featureText, { color: colors.muted }]}>
                {item}
              </Text>
            </View>
          ))}
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            App Info
          </Text>

          <InfoRow label="Version" value="1.0.0" colors={colors} />
          <InfoRow label="Mode" value="Offline first" colors={colors} />
          <InfoRow label="Platform" value="Android first" colors={colors} />
          <InfoRow
            label="App Name"
            value="CricScore: Offline Cricket Scoring"
            colors={colors}
          />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Developer
          </Text>

          <Text style={[styles.developerText, { color: colors.muted }]}>
            Designed and developed by Usama.
          </Text>

          <Text style={[styles.developerSubText, { color: colors.muted }]}>
            Made for cricket lovers who want a simple, fast and reliable way to
            score matches.
          </Text>
        </View>

        <Text style={[styles.footer, { color: colors.muted }]}>
          Made for cricket lovers 🏏 • By Usama
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoRow({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: any;
}) {
  return (
    <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
      <Text style={[styles.infoLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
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
  headerBtnText: {
    fontSize: 30,
    fontWeight: "900",
    marginTop: -3,
  },
  homeText: {
    fontSize: 20,
    fontWeight: "900",
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
  },
  container: {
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
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  logoImage: {
    width: 72,
    height: 72,
  },
  appName: {
    fontSize: 30,
    fontWeight: "900",
  },
  tagline: {
    fontSize: 14,
    fontWeight: "900",
    marginTop: 4,
  },
  description: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center",
    marginTop: 12,
  },
  card: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 10,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 7,
  },
  bullet: {
    fontSize: 18,
    fontWeight: "900",
    marginRight: 8,
    marginTop: -2,
  },
  featureText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: "800",
  },
  infoValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 13,
    fontWeight: "900",
  },
  developerText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 20,
  },
  developerSubText: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    marginTop: 8,
  },
  footer: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 8,
  },
});
