import { clearSavedMatches } from "@/utils/match-storage";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useAppTheme } from "@/utils/theme-context";

const SUPPORT_URL = "https://musama99.github.io/usama-apps-studio/support/";
const PRIVACY_URL =
  "https://musama99.github.io/usama-apps-studio/privacy/cricscore.html";
export default function SettingsScreen() {
  const { colors, preference, setThemePreference } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [showResetModal, setShowResetModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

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

  const resetAllMatches = async () => {
    // Prevent another deletion while one is already running.
    if (isResetting) {
      return;
    }

    setIsResetting(true);

    try {
      await clearSavedMatches();

      setShowResetModal(false);

      setTimeout(() => {
        setShowSuccessModal(true);
      }, 250);
    } catch (error) {
      console.error("Failed to delete saved matches:", error);
    } finally {
      setIsResetting(false);
    }
  };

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
          accessibilityRole="button"
        >
          <Text style={[styles.headerBtnText, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>

        <Text style={[styles.title, { color: colors.text }]}>Settings</Text>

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
        contentContainerStyle={[
          styles.container,
          { width: "100%", maxWidth: 720, alignSelf: "center" },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Appearance
          </Text>
          <SettingsRow
            icon="⚙️"
            title="Automatic"
            subtitle="Follow your device appearance"
            accent="#475569"
            colors={colors}
            selected={preference === "system"}
            onPress={() => void setThemePreference("system")}
          />
          <SettingsRow
            icon="☀️"
            title="Light"
            subtitle="Always use the light theme"
            accent="#D97706"
            colors={colors}
            selected={preference === "light"}
            onPress={() => void setThemePreference("light")}
          />
          <SettingsRow
            icon="🌙"
            title="Dark"
            subtitle="Always use the dark theme"
            accent="#0F172A"
            colors={colors}
            selected={preference === "dark"}
            onPress={() => void setThemePreference("dark")}
          />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            App Preferences
          </Text>
          <PreferenceRow
            label="Default Overs"
            value="20 overs"
            colors={colors}
          />
          <PreferenceRow
            label="Default Wickets"
            value="10 wickets"
            colors={colors}
          />
          <PreferenceRow
            label="Scoring Mode"
            value="Offline first"
            colors={colors}
          />
          <PreferenceRow
            label="Match Data"
            value="Stored on device"
            colors={colors}
          />
          <Text style={[styles.note, { color: colors.muted }]}>
            More editable preferences can be added in future updates.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Support & Information
          </Text>
          <SettingsRow
            icon="📘"
            title="Help & Guide"
            subtitle="Learn scoring rules and app features"
            accent="#7C3AED"
            colors={colors}
            onPress={() => router.push("/help-guide")}
          />
          <SettingsRow
            icon="ℹ️"
            title="About CricScore"
            subtitle="Version, website, privacy and support links"
            accent="#0284C7"
            colors={colors}
            onPress={() => router.push("/about")}
          />
          <SettingsRow
            icon="🔒"
            title="Privacy Policy"
            subtitle="Open CricScore privacy policy"
            accent="#16A34A"
            colors={colors}
            onPress={() => openUrl(PRIVACY_URL)}
          />
          <SettingsRow
            icon="🛠️"
            title="Support Website"
            subtitle="Report issues or request features"
            accent="#EA580C"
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
            Data
          </Text>
          <SettingsRow
            icon="🗑️"
            title="Reset All Matches"
            subtitle="Permanently delete all saved match data"
            accent="#7F1D1D"
            colors={colors}
            titleColor={colors.danger}
            onPress={() => setShowResetModal(true)}
          />
        </View>

        <Text style={[styles.footer, { color: colors.muted }]}>
          CricScore © {new Date().getFullYear()} · Usama Apps Studio
        </Text>
      </ScrollView>

      <Modal
        visible={showResetModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isResetting) {
            setShowResetModal(false);
          }
        }}
      >
        <View
          style={[
            styles.modalOverlay,
            {
              paddingTop: insets.top + 20,
              paddingBottom: insets.bottom + 20,
            },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalIconCircle}>
              <Text style={styles.modalIcon}>🗑️</Text>
            </View>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Reset All Matches?
            </Text>
            <Text style={[styles.modalMessage, { color: colors.muted }]}>
              This will permanently delete all saved matches. This action cannot
              be undone.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.modalCancelButton,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  },
                  isResetting && styles.disabledButton,
                ]}
                onPress={() => setShowResetModal(false)}
                disabled={isResetting}
                accessibilityRole="button"
              >
                <Text
                  style={[styles.modalCancelText, { color: colors.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.76}
                  allowFontScaling={false}
                >
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalDeleteButton,
                  isResetting && styles.disabledButton,
                ]}
                onPress={resetAllMatches}
                disabled={isResetting}
                accessibilityRole="button"
              >
                <Text
                  style={styles.modalDeleteText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                  allowFontScaling={false}
                >
                  {isResetting ? "Deleting..." : "Delete All"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSuccessModal(false)}
      >
        <View
          style={[
            styles.modalOverlay,
            {
              paddingTop: insets.top + 20,
              paddingBottom: insets.bottom + 20,
            },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <View style={styles.successIconCircle}>
              <Text style={styles.modalIcon}>✓</Text>
            </View>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Matches Deleted
            </Text>
            <Text style={[styles.modalMessage, { color: colors.muted }]}>
              All saved matches have been successfully removed from this device.
            </Text>
            <TouchableOpacity
              style={[
                styles.modalOkButton,
                { backgroundColor: colors.primary },
              ]}
              onPress={() => setShowSuccessModal(false)}
              accessibilityRole="button"
            >
              <Text style={styles.modalOkText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function SettingsRow({
  icon,
  title,
  subtitle,
  accent,
  colors,
  onPress,
  titleColor,
  selected = false,
}: {
  icon: string;
  title: string;
  subtitle: string;
  accent: string;
  colors: any;
  onPress: () => void;
  titleColor?: string;
  selected?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.row, { borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected }}
    >
      <View style={[styles.iconBox, { backgroundColor: accent }]}>
        <Text style={styles.iconText}>{icon}</Text>
      </View>
      <View style={styles.rowTextWrap}>
        <Text style={[styles.rowTitle, { color: titleColor || colors.text }]}>
          {title}
        </Text>
        <Text style={[styles.rowSubtitle, { color: colors.muted }]}>
          {subtitle}
        </Text>
      </View>
      <Text style={[styles.rowArrow, { color: colors.primaryLight }]}>
        {selected ? "✓" : "›"}
      </Text>
    </TouchableOpacity>
  );
}

function PreferenceRow({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: any;
}) {
  return (
    <View style={[styles.preferenceRow, { borderBottomColor: colors.border }]}>
      <Text style={[styles.preferenceLabel, { color: colors.muted }]}>
        {label}
      </Text>
      <Text style={[styles.preferenceValue, { color: colors.text }]}>
        {value}
      </Text>
    </View>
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
  container: { padding: 14, paddingBottom: 30 },
  card: { borderRadius: 18, padding: 14, borderWidth: 1, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "900", marginBottom: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: { fontSize: 21 },
  rowTextWrap: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: "900" },
  rowSubtitle: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
    lineHeight: 17,
  },
  rowArrow: { fontSize: 26, fontWeight: "900" },
  preferenceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: 1,
    paddingVertical: 11,
  },
  preferenceLabel: { fontSize: 13, fontWeight: "800" },
  preferenceValue: {
    fontSize: 13,
    fontWeight: "900",
    textAlign: "right",
    flex: 1,
  },
  note: { fontSize: 12, fontWeight: "700", lineHeight: 18, marginTop: 12 },
  footer: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
  },
  modalCard: {
    maxWidth: 480,
    maxHeight: "90%",
    alignSelf: "center",
    width: "100%",
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    alignItems: "center",
  },
  modalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#7F1D1D",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  modalIcon: { fontSize: 28, color: "#FFFFFF", fontWeight: "900" },
  modalTitle: { fontSize: 21, fontWeight: "900", textAlign: "center" },
  modalMessage: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
  },
  modalActions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginTop: 20,
  },
  modalCancelButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  modalCancelText: {
    width: "100%",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  modalDeleteButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DC2626",
  },
  modalDeleteText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#16A34A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  modalOkButton: {
    width: "100%",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 20,
  },
  modalOkText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
  disabledButton: {
    opacity: 0.55,
  },
});
