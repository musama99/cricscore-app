import Constants from "expo-constants";
import { router } from "expo-router";
import {
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAppTheme } from "@/utils/theme-context";

const APP_VERSION = Constants.expoConfig?.version ?? "Unknown";
const PACKAGE_NAME = "com.usamaappsstudio.cricscore";
const WEBSITE_URL = "https://musama99.github.io/usama-apps-studio/";
const APP_PAGE_URL =
  "https://musama99.github.io/usama-apps-studio/apps/cricscore/";
const PRIVACY_URL =
  "https://musama99.github.io/usama-apps-studio/privacy/index.html";
const SUPPORT_URL = "https://musama99.github.io/usama-apps-studio/support/";
const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PACKAGE_NAME}`;

const openUrl = async (url: string) => {
  try {
    const supported = await Linking.canOpenURL(url);

    if (!supported) {
      throw new Error("Unsupported URL");
    }

    await Linking.openURL(url);
  } catch {
    Alert.alert(
      "Link Unavailable",
      "This link could not be opened on your device. Please try again later.",
    );
  }
};

const checkForUpdates = () => openUrl(PLAY_STORE_URL);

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
          accessibilityLabel="Go back"
          hitSlop={10}
          activeOpacity={0.7}
        
  accessibilityRole="button"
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
          accessibilityLabel="Go home"
          hitSlop={10}
          activeOpacity={0.7}
        
  accessibilityRole="button"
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
            innings, view scorecards, generate posters, export reports and share
            match results.
          </Text>

          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            onPress={checkForUpdates}
            activeOpacity={0.85}
          
  accessibilityRole="button"
>
            <Text style={styles.primaryButtonText}>Check for Updates</Text>
          </TouchableOpacity>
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
          <InfoRow label="Version" value={APP_VERSION} colors={colors} />
          <InfoRow label="Package" value={PACKAGE_NAME} colors={colors} />
          <InfoRow label="Mode" value="Offline first" colors={colors} />
          <InfoRow label="Platform" value="Android first" colors={colors} />
          <InfoRow
            label="Developer"
            value="Usama Apps Studio"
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
            Links
          </Text>

          <LinkRow
            icon="🌐"
            title="Website"
            subtitle="Visit Usama Apps Studio"
            colors={colors}
            onPress={() => openUrl(WEBSITE_URL)}
          />
          <LinkRow
            icon="🏏"
            title="CricScore Page"
            subtitle="View product details"
            colors={colors}
            onPress={() => openUrl(APP_PAGE_URL)}
          />
          <LinkRow
            icon="🔒"
            title="Privacy Policy"
            subtitle="Read CricScore privacy information"
            colors={colors}
            onPress={() => openUrl(PRIVACY_URL)}
          />
          <LinkRow
            icon="🛠️"
            title="Support"
            subtitle="Get help, report bugs or request features"
            colors={colors}
            onPress={() => openUrl(SUPPORT_URL)}
          />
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
            "Scorecards, overs and analytics tabs",
            "Partnerships, Manhattan and Worm graphs",
            "Match history with search",
            "Scorecard images, match posters and PDF reports",
            "Dark and light theme support",
            "Designed to work offline",
          ].map((item) => (
            <View key={item} style={styles.featureRow}>
              <Text style={[styles.bullet, { color: colors.primaryLight }]}>
                •
              </Text>
              <Text style={[styles.featureText, { color: colors.muted }]}>
                {" "}
                {item}
              </Text>
            </View>
          ))}
        </View>

        <Text style={[styles.footer, { color: colors.muted }]}>
          CricScore © {new Date().getFullYear()} · Usama Apps Studio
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

function LinkRow({
  icon,
  title,
  subtitle,
  colors,
  onPress,
}: {
  icon: string;
  title: string;
  subtitle: string;
  colors: any;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.linkRow, { borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
    
  accessibilityRole="button"
>
      <View
        style={[styles.linkIcon, { backgroundColor: colors.primary + "22" }]}
      >
        <Text style={styles.linkEmoji}>{icon}</Text>
      </View>
      <View style={styles.linkTextWrap}>
        <Text style={[styles.linkTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.linkSubtitle, { color: colors.muted }]}>
          {subtitle}
        </Text>
      </View>
      <Text style={[styles.linkArrow, { color: colors.primaryLight }]}>›</Text>
    </TouchableOpacity>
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
  title: { fontSize: 20, fontWeight: "900" },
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
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  logoImage: { width: 72, height: 72 },
  appName: { fontSize: 30, fontWeight: "900" },
  tagline: { fontSize: 14, fontWeight: "900", marginTop: 4 },
  description: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center",
    marginTop: 12,
  },
  primaryButton: {
    marginTop: 18,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 13,
    width: "100%",
    alignItems: "center",
  },
  primaryButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
  card: { borderRadius: 18, padding: 14, borderWidth: 1, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "900", marginBottom: 10 },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  infoLabel: { fontSize: 13, fontWeight: "800" },
  infoValue: { flex: 1, textAlign: "right", fontSize: 13, fontWeight: "900" },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 12,
  },
  linkIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  linkEmoji: { fontSize: 20 },
  linkTextWrap: { flex: 1 },
  linkTitle: { fontSize: 14, fontWeight: "900" },
  linkSubtitle: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
    lineHeight: 17,
  },
  linkArrow: { fontSize: 26, fontWeight: "900" },
  featureRow: { flexDirection: "row", alignItems: "flex-start", marginTop: 7 },
  bullet: { fontSize: 18, fontWeight: "900", marginRight: 8, marginTop: -2 },
  featureText: { flex: 1, fontSize: 13, fontWeight: "700", lineHeight: 19 },
  footer: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 8,
  },
});
