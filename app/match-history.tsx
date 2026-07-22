import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  deleteMatch,
  getSavedMatches,
  SavedMatch,
} from "@/utils/match-storage";
import { useAppTheme } from "@/utils/theme-context";

export default function MatchHistoryScreen() {
  const { colors, isDark } = useAppTheme();
  const [matches, setMatches] = useState<SavedMatch[]>([]);
  const [searchText, setSearchText] = useState("");
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [selectedMatchToDelete, setSelectedMatchToDelete] =
    useState<SavedMatch | null>(null);

  const loadMatches = async () => {
    const saved = await getSavedMatches();
    setMatches(saved);
  };

  useFocusEffect(
    useCallback(() => {
      loadMatches();
    }, []),
  );

  const openMatch = (match: SavedMatch) => {
    if (match.status === "completed") {
      openMatchSummary(match);
      return;
    }

    router.push({
      pathname: "/scoring",
      params: {
        resumeMatchId: match.id,
        matchId: match.id,
        matchName: match.data.matchName,
        battingTeam: match.data.battingTeam,
        bowlingTeam: match.data.bowlingTeam,
        overs: String(match.data.totalOvers),
        wickets: String(match.data.totalWickets),
        innings: String(match.data.inningsNumber),
        target: match.data.target ? String(match.data.target) : "",
        firstInningsData: match.data.firstInningsData
          ? JSON.stringify(match.data.firstInningsData)
          : "",
      },
    });
  };

  const openMatchSummary = (match: SavedMatch) => {
    router.push({
      pathname: "/match-summary",
      params: {
        matchName: match.data.matchName,
        matchResultMessage:
          match.result || match.data.matchResult?.message || "",
        firstInningsData: match.data.firstInningsData
          ? JSON.stringify(match.data.firstInningsData)
          : "",
        secondInningsData: match.data.currentInningsData
          ? JSON.stringify(match.data.currentInningsData)
          : "",
      },
    });
  };

  const openScorecard = (match: SavedMatch) => {
    const innings = match.data.currentInningsData;
    if (!innings) return;

    router.push({
      pathname: "/scorecard",
      params: {
        matchName: match.data.matchName,
        from: "match-history",
        battingTeam: innings.battingTeam,
        bowlingTeam: innings.bowlingTeam,
        totalRuns: String(innings.totalRuns),
        totalWicketsDown: String(innings.totalWicketsDown),
        oversDisplay: innings.oversDisplay,
        crr: innings.crr,
        extras: String(innings.extras),
        totalOvers: String(match.data.totalOvers),
        totalWickets: String(match.data.totalWickets),
        striker: innings.striker,
        nonStriker: innings.nonStriker,
        currentBowler: innings.currentBowler,
        balls: JSON.stringify(innings.balls || []),
        innings: String(match.data.inningsNumber),
        target: match.data.target ? String(match.data.target) : "",
        firstInningsData: match.data.firstInningsData
          ? JSON.stringify(match.data.firstInningsData)
          : "",
        isMatchOver: match.data.isMatchOver ? "true" : "",
        matchResultMessage:
          match.result || match.data.matchResult?.message || "",
      },
    });
  };

  const askDeleteMatch = (match: SavedMatch) => {
    setSelectedMatchToDelete(match);
    setDeleteConfirmVisible(true);
  };

  const closeDeleteConfirm = () => {
    setDeleteConfirmVisible(false);
    setSelectedMatchToDelete(null);
  };

  const confirmDeleteMatch = async () => {
    if (!selectedMatchToDelete) return;

    await deleteMatch(selectedMatchToDelete.id);
    closeDeleteConfirm();
    loadMatches();
  };

  const filteredMatches = matches.filter((match) => {
    const query = searchText.trim().toLowerCase();

    if (!query) return true;

    const searchableText = [
      match.matchName,
      match.battingTeam,
      match.bowlingTeam,
      match.status,
      match.result || "",
      match.scoreText || "",
      match.data?.matchName || "",
      match.data?.battingTeam || "",
      match.data?.bowlingTeam || "",
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(query);
  });

  const completedCount = matches.filter(
    (match) => match.status === "completed",
  ).length;
  const liveCount = matches.filter(
    (match) => match.status === "in_progress",
  ).length;
  const inningsBreakCount = matches.filter(
    (match) => match.status === "innings_break",
  ).length;

  const getStatusConfig = (status: SavedMatch["status"]) => {
    if (status === "completed") {
      return {
        label: "Completed",
        emoji: "✅",
        accent: "#16A34A",
        bg: isDark ? "rgba(22, 163, 74, 0.18)" : "#DCFCE7",
        text: isDark ? "#BBF7D0" : "#166534",
      };
    }

    if (status === "innings_break") {
      return {
        label: "Innings Break",
        emoji: "🟡",
        accent: "#FACC15",
        bg: isDark ? "rgba(250, 204, 21, 0.18)" : "#FEF3C7",
        text: isDark ? "#FDE68A" : "#92400E",
      };
    }

    return {
      label: "Live",
      emoji: "🔵",
      accent: "#2563EB",
      bg: isDark ? "rgba(37, 99, 235, 0.18)" : "#DBEAFE",
      text: isDark ? "#BFDBFE" : "#1D4ED8",
    };
  };

  const getPrimaryActionLabel = (status: SavedMatch["status"]) => {
    if (status === "completed") return "📋 Summary";
    if (status === "innings_break") return "▶ Continue";
    return "▶ Resume";
  };

  const getFormattedDate = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Recently updated";

    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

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
        >
          <Text style={[styles.headerBtnText, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={[styles.title, { color: colors.text }]}>
            🏏 Match History
          </Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            Resume, review and manage matches
          </Text>
        </View>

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
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.container,
          { backgroundColor: colors.background },
        ]}
      >
        <View style={styles.statsRow}>
          <View
            style={[
              styles.statChip,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <Text style={styles.statEmoji}>🏏</Text>
            <View>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {matches.length}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                Matches
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.statChip,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <Text style={styles.statEmoji}>✅</Text>
            <View>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {completedCount}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                Done
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.statChip,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <Text style={styles.statEmoji}>🔵</Text>
            <View>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {liveCount + inningsBreakCount}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                Active
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.screen,
              borderColor: colors.border,
              shadowColor: isDark ? "#000" : "#94A3B8",
            },
          ]}
        >
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search match or team..."
            placeholderTextColor={colors.muted}
            value={searchText}
            onChangeText={setSearchText}
          />
          {!!searchText && (
            <TouchableOpacity
              style={[
                styles.clearSearchButton,
                { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" },
              ]}
              onPress={() => setSearchText("")}
            >
              <Text style={[styles.clearSearchText, { color: colors.muted }]}>
                ✕
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {matches.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <Text style={styles.emptyIcon}>🏏</Text>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No matches yet
            </Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              Start your first match and it will appear here.
            </Text>
          </View>
        ) : filteredMatches.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <Text style={styles.emptyIcon}>🔎</Text>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No matches found
            </Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              Try searching another match or team name.
            </Text>
          </View>
        ) : (
          filteredMatches.map((match) => {
            const statusConfig = getStatusConfig(match.status);

            return (
              <View
                key={match.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.screen,
                    borderColor: colors.border,
                    shadowColor: isDark ? "#000" : "#94A3B8",
                  },
                ]}
              >
                <View
                  style={[
                    styles.cardAccent,
                    { backgroundColor: statusConfig.accent },
                  ]}
                />

                <View style={styles.cardTopRow}>
                  <View style={styles.matchTitleWrap}>
                    <Text
                      style={[styles.matchName, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {match.matchName}
                    </Text>
                    <Text
                      style={[styles.teams, { color: colors.muted }]}
                      numberOfLines={1}
                    >
                      {match.battingTeam} vs {match.bowlingTeam}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: statusConfig.bg,
                        borderColor: statusConfig.accent,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.statusText, { color: statusConfig.text }]}
                      numberOfLines={1}
                    >
                      {statusConfig.emoji} {statusConfig.label}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.scorePanel,
                    {
                      backgroundColor: isDark ? "#111827" : "#F8FAFC",
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.scoreLeft}>
                    <Text style={[styles.scoreLabel, { color: colors.muted }]}>
                      Current Score
                    </Text>

                    {!!match.scoreText ? (
                      <Text style={styles.scoreText} numberOfLines={1}>
                        {match.scoreText}
                      </Text>
                    ) : (
                      <Text
                        style={[styles.noScoreText, { color: colors.muted }]}
                      >
                        Score unavailable
                      </Text>
                    )}
                  </View>
                </View>

                {!!match.result && (
                  <View
                    style={[
                      styles.resultPill,
                      {
                        backgroundColor: isDark ? "#052E16" : "#DCFCE7",
                        borderColor: "#22C55E",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.resultText,
                        { color: isDark ? "#BBF7D0" : "#166534" },
                      ]}
                      numberOfLines={2}
                    >
                      🏆 {match.result}
                    </Text>
                  </View>
                )}

                <Text style={[styles.dateText, { color: colors.muted }]}>
                  🕒 Updated {getFormattedDate(match.updatedAt)}
                </Text>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      { backgroundColor: colors.primary },
                    ]}
                    onPress={() => openMatch(match)}
                  >
                    <Text
                      style={styles.primaryButtonText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}
                    >
                      {getPrimaryActionLabel(match.status)}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.scorecardButton,
                      {
                        backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
                        borderColor: colors.primaryLight,
                      },
                    ]}
                    onPress={() => openScorecard(match)}
                  >
                    <Text
                      style={[
                        styles.scorecardButtonText,
                        { color: colors.primaryLight },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}
                    >
                      📊 Scorecard
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => askDeleteMatch(match)}
                  >
                    <Text style={styles.deleteButtonText}>🗑️</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={deleteConfirmVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <Text style={styles.modalIcon}>🗑️</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Delete Match?
            </Text>
            <Text style={[styles.modalMessage, { color: colors.muted }]}>
              {selectedMatchToDelete
                ? `Are you sure you want to delete "${selectedMatchToDelete.matchName}"? This action cannot be undone.`
                : "Are you sure you want to delete this match?"}
            </Text>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={[
                  styles.modalCancelButton,
                  {
                    backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
                    borderColor: colors.border,
                  },
                ]}
                onPress={closeDeleteConfirm}
              >
                <Text
                  style={[styles.modalCancelButtonText, { color: colors.text }]}
                >
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalDeleteButton}
                onPress={confirmDeleteMatch}
              >
                <Text style={styles.modalDeleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 12,
    textAlign: "center",
    flexShrink: 1,
  },
  container: {
    padding: 14,
    paddingBottom: 30,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  statChip: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  statEmoji: {
    fontSize: 18,
  },
  statValue: {
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 18,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  searchBox: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    paddingVertical: 0,
  },
  clearSearchButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  clearSearchText: {
    fontSize: 14,
    fontWeight: "900",
  },
  emptyCard: {
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 38,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "900",
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 6,
    lineHeight: 19,
  },
  card: {
    position: "relative",
    borderRadius: 20,
    padding: 14,
    paddingLeft: 18,
    borderWidth: 1,
    marginBottom: 12,
    overflow: "hidden",
    shadowOpacity: 0.08,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  cardAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  matchTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  matchName: {
    fontSize: 16,
    fontWeight: "900",
  },
  teams: {
    fontSize: 12,
    fontWeight: "800",
    marginTop: 4,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    maxWidth: 122,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "900",
  },
  scorePanel: {
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  scoreLeft: {
    flex: 1,
    minWidth: 0,
  },
  scoreLabel: {
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  scoreText: {
    color: "#22C55E",
    fontSize: 21,
    fontWeight: "900",
    marginTop: 2,
  },
  noScoreText: {
    fontSize: 13,
    fontWeight: "800",
    marginTop: 3,
  },
  resultPill: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 10,
  },
  resultText: {
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: 17,
  },
  dateText: {
    fontSize: 11,
    fontWeight: "800",
    marginTop: 9,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  primaryButton: {
    flex: 1,
    borderRadius: 13,
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    textAlign: "left",
    width: "100%",
    includeFontPadding: false,
  },
  scorecardButton: {
    flex: 1,
    borderRadius: 13,
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: "flex-start",
    justifyContent: "center",
    borderWidth: 1,
  },
  scorecardButtonText: {
    fontSize: 12,
    fontWeight: "900",
    textAlign: "left",
    width: "100%",
    includeFontPadding: false,
  },
  deleteButton: {
    width: 44,
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: "center",
    backgroundColor: "#7F1D1D",
  },
  deleteButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    alignItems: "center",
  },
  modalIcon: {
    fontSize: 42,
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "900",
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  modalButtonRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 20,
  },
  modalCancelButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
  },
  modalCancelButtonText: {
    fontSize: 15,
    fontWeight: "900",
  },
  modalDeleteButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "#DC2626",
  },
  modalDeleteButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
});
