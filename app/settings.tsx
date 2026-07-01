import { router } from "expo-router";
import { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { deleteMatch, getSavedMatches } from "@/utils/match-storage";
import { useAppTheme } from "@/utils/theme-context";

export default function SettingsScreen() {
  const { colors, isDark, toggleTheme } = useAppTheme();
  const [showResetModal, setShowResetModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const resetAllMatches = async () => {
    const matches = await getSavedMatches();
    await Promise.all(matches.map((match) => deleteMatch(match.id)));

    setShowResetModal(false);

    setTimeout(() => {
      setShowSuccessModal(true);
    }, 250);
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
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Appearance
          </Text>

          <TouchableOpacity
            style={[styles.row, { borderColor: colors.border }]}
            onPress={toggleTheme}
          >
            <View
              style={[
                styles.iconBox,
                { backgroundColor: isDark ? "#FACC15" : "#0F172A" },
              ]}
            >
              <Text style={styles.iconText}>{isDark ? "☀️" : "🌙"}</Text>
            </View>

            <View style={styles.rowTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                {isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              </Text>
              <Text style={[styles.rowSubtitle, { color: colors.muted }]}>
                Change app appearance for this session
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Support
          </Text>

          <TouchableOpacity
            style={[styles.row, { borderColor: colors.border }]}
            onPress={() => router.push("/help-guide")}
          >
            <View style={[styles.iconBox, { backgroundColor: "#7C3AED" }]}>
              <Text style={styles.iconText}>📘</Text>
            </View>

            <View style={styles.rowTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Help & Guide
              </Text>
              <Text style={[styles.rowSubtitle, { color: colors.muted }]}>
                Learn scoring rules and app features
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.row, { borderColor: colors.border }]}
            onPress={() => router.push("/about")}
          >
            <View style={[styles.iconBox, { backgroundColor: "#0284C7" }]}>
              <Text style={styles.iconText}>ℹ️</Text>
            </View>

            <View style={styles.rowTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                About CricScore
              </Text>
              <Text style={[styles.rowSubtitle, { color: colors.muted }]}>
                Version, features and app information
              </Text>
            </View>
          </TouchableOpacity>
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

          <TouchableOpacity
            style={[styles.row, { borderColor: colors.border }]}
            onPress={() => setShowResetModal(true)}
          >
            <View style={[styles.iconBox, { backgroundColor: "#7F1D1D" }]}>
              <Text style={styles.iconText}>🗑️</Text>
            </View>

            <View style={styles.rowTextWrap}>
              <Text style={[styles.rowTitle, { color: colors.danger }]}>
                Reset All Matches
              </Text>
              <Text style={[styles.rowSubtitle, { color: colors.muted }]}>
                Permanently delete all saved match data
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <Text style={[styles.footer, { color: colors.muted }]}>
          CricScore © 2026 🏏 Developed by Usama
        </Text>
      </ScrollView>
      <Modal visible={showResetModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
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
                  { borderColor: colors.border, backgroundColor: colors.card },
                ]}
                onPress={() => setShowResetModal(false)}
              >
                <Text style={[styles.modalCancelText, { color: colors.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalDeleteButton}
                onPress={resetAllMatches}
              >
                <Text style={styles.modalDeleteText}>Delete All</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={showSuccessModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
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
            >
              <Text style={styles.modalOkText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  card: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  iconText: {
    fontSize: 20,
  },
  rowTextWrap: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "900",
  },
  rowSubtitle: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 3,
    lineHeight: 17,
  },
  footer: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 22,
  },
  modalCard: {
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
  modalIcon: {
    fontSize: 28,
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: "900",
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
    width: "100%",
  },
  modalCancelButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    borderWidth: 1,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: "900",
  },
  modalDeleteButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    backgroundColor: "#DC2626",
  },
  modalDeleteText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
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
  modalOkText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
});
