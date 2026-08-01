import * as FileSystem from "expo-file-system/legacy";
import { buildPdfReportHtml } from "@/utils/pdf-report";
import { useAppTheme } from "@/utils/theme-context";
import * as Print from "expo-print";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useMemo, useState } from "react";
import {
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

type DeliveryType =
  | "wide"
  | "noBall"
  | "bye"
  | "legBye"
  | "wicket"
  | "wideWicket"
  | "noBallWicket";

type WicketType =
  | "bowled"
  | "caught"
  | "stumped"
  | "runOut"
  | "lbw"
  | "hitWicket";

type Ball = {
  deliveryType: DeliveryType | null;
  selectedRuns: number;
  teamRuns: number;
  batterRuns: number;
  extraRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  striker: string;
  nonStriker: string;
  bowler: string;
  wicketType?: WicketType;
  dismissedPlayer?: string;
  label: string;
};

type InningsSnapshot = {
  innings: number;
  matchName: string;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  totalWicketsDown: number;
  oversDisplay: string;
  crr: string;
  extras: number;
  totalOvers: number;
  totalWickets: number;
  striker: string;
  nonStriker: string;
  currentBowler: string;
  balls: Ball[];
  target?: number;
};

type BatterStat = {
  name: string;
  team?: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
};

type BowlerStat = {
  name: string;
  team?: string;
  runs: number;
  legalBalls: number;
  wickets: number;
};

const parseSnapshot = (value: unknown): InningsSnapshot | null => {
  try {
    if (!value) return null;
    const parsed = JSON.parse(String(value));
    return parsed && Array.isArray(parsed.balls) ? parsed : null;
  } catch {
    return null;
  }
};

const getBattingStats = (innings: InningsSnapshot): BatterStat[] => {
  const stats: Record<string, BatterStat> = {};
  const ensureBatter = (name?: string) => {
    if (!name) return;
    if (!stats[name])
      stats[name] = {
        name,
        team: innings.battingTeam,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
      };
  };
  innings.balls.forEach((ball) => {
    ensureBatter(ball.striker);
    ensureBatter(ball.nonStriker);
    ensureBatter(ball.dismissedPlayer);
    if (!ball.striker) return;
    stats[ball.striker].runs += ball.batterRuns;
    const countsAsBall =
      ball.isLegal ||
      ((ball.deliveryType === "noBall" ||
        ball.deliveryType === "noBallWicket") &&
        ball.batterRuns > 0);
    if (countsAsBall) stats[ball.striker].balls += 1;
    if (ball.batterRuns === 4) stats[ball.striker].fours += 1;
    if (ball.batterRuns === 6) stats[ball.striker].sixes += 1;
  });
  return Object.values(stats).sort(
    (a, b) => b.runs - a.runs || a.balls - b.balls,
  );
};

const getBowlingStats = (innings: InningsSnapshot): BowlerStat[] => {
  const stats: Record<string, BowlerStat> = {};
  innings.balls.forEach((ball) => {
    if (!ball.bowler) return;
    if (!stats[ball.bowler])
      stats[ball.bowler] = {
        name: ball.bowler,
        team: innings.bowlingTeam,
        runs: 0,
        legalBalls: 0,
        wickets: 0,
      };
    if (ball.isLegal) stats[ball.bowler].legalBalls += 1;
    if (ball.deliveryType !== "bye" && ball.deliveryType !== "legBye")
      stats[ball.bowler].runs += ball.teamRuns;
    if (ball.isWicket && ball.wicketType !== "runOut")
      stats[ball.bowler].wickets += 1;
  });
  return Object.values(stats).sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs,
  );
};

export default function PdfPreviewScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const matchName = String(params.matchName || "Match");
  const resultMessage = String(params.matchResultMessage || "").replace(
    /\.$/,
    "",
  );

  const firstInnings = useMemo(
    () => parseSnapshot(params.firstInningsData),
    [params.firstInningsData],
  );
  const secondInnings = useMemo(
    () => parseSnapshot(params.secondInningsData),
    [params.secondInningsData],
  );

  const firstBatters = useMemo(
    () => (firstInnings ? getBattingStats(firstInnings) : []),
    [firstInnings],
  );
  const secondBatters = useMemo(
    () => (secondInnings ? getBattingStats(secondInnings) : []),
    [secondInnings],
  );
  const firstBowlers = useMemo(
    () => (firstInnings ? getBowlingStats(firstInnings) : []),
    [firstInnings],
  );
  const secondBowlers = useMemo(
    () => (secondInnings ? getBowlingStats(secondInnings) : []),
    [secondInnings],
  );

  const isFullMatch = Boolean(firstInnings && secondInnings);

  const showNotice = (title: string, message: string) => {
    setNoticeTitle(title);
    setNoticeMessage(message);
    setNoticeVisible(true);
  };

  const cardBg = isDark ? "#0F172A" : "#FFFFFF";
  const cardBorder = isDark ? "#1E293B" : "#E2E8F0";
  const accentBg = isDark ? "#052E16" : "#DCFCE7";
  const accentText = isDark ? "#DCFCE7" : "#14532D";
  const mutedText = isDark ? "#94A3B8" : "#64748B";


  const exportPdf = async () => {
    if (!firstInnings || isExporting) {
      if (!firstInnings) {
        showNotice("PDF Unavailable", "Innings data is not ready yet.");
      }
      return;
    }

    let generatedUri: string | null = null;
    let sharedUri: string | null = null;
    setIsExporting(true);

    try {
      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        showNotice(
          "Sharing Unavailable",
          "PDF sharing is not available on this device.",
        );
        return;
      }

      const html = buildPdfReportHtml({
        matchName,
        resultMessage,
        firstInnings,
        secondInnings,
      });
      const result = await Print.printToFileAsync({ html });
      generatedUri = result.uri;
      const safeName = matchName.replace(/[^a-zA-Z0-9_\-]/g, "_");
      sharedUri = `${FileSystem.cacheDirectory}${safeName}_MatchReport.pdf`;
      await FileSystem.moveAsync({ from: generatedUri, to: sharedUri });
      generatedUri = null;
      await Sharing.shareAsync(sharedUri, {
        dialogTitle: `${safeName}_MatchReport.pdf`,
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
      });
    } catch {
      showNotice("Export Failed", "Unable to generate PDF. Please try again.");
    } finally {
      for (const uri of [generatedUri, sharedUri]) {
        if (uri) {
          await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
        }
      }
      setIsExporting(false);
    }
  };


  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* ── Header ── */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.background, borderBottomColor: cardBorder },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: cardBg, borderColor: cardBorder },
          ]}
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          hitSlop={10}
        
  accessibilityRole="button"
>
          <Text style={[styles.headerBtnText, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            PDF Preview
          </Text>
          <Text style={[styles.headerSub, { color: mutedText }]}>
            {matchName}
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: cardBg, borderColor: cardBorder },
          ]}
          onPress={() => router.replace("/home")}
          accessibilityLabel="Go home"
          hitSlop={10}
        
  accessibilityRole="button"
>
          <Text
            style={[styles.headerBtnText, { color: colors.text, fontSize: 18 }]}
          >
            ⌂
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          {
            width: "100%",
            maxWidth: 1100,
            alignSelf: "center",
            backgroundColor: colors.background,
          },
        ]}
      >
        {/* ── Report Type Banner ── */}
        <View
          style={[
            styles.reportBanner,
            { backgroundColor: cardBg, borderColor: cardBorder },
          ]}
        >
          <View style={styles.reportBannerBar} />
          <View style={styles.reportBannerBody}>
            <Text style={styles.reportBannerIcon}>📋</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.reportBannerTitle, { color: colors.text }]}>
                {isFullMatch ? "Full Match Report" : "Innings Report"}
              </Text>
              <Text style={[styles.reportBannerSub, { color: mutedText }]}>
                {isFullMatch
                  ? "Cover page · 2 innings · batting · bowling · extras · FOW · partnerships"
                  : "Cover page · 1 innings · batting · bowling · extras · FOW · partnerships"}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Innings Score Cards ── */}
        {[firstInnings, secondInnings].filter(Boolean).map((inn, i) => {
          const inningsData = inn!;
          const batters = i === 0 ? firstBatters : secondBatters;
          const bowlers = i === 0 ? firstBowlers : secondBowlers;
          const topBatter = batters[0];
          const topBowler = bowlers[0];
          return (
            <View
              key={i}
              style={[
                styles.inningsCard,
                { backgroundColor: cardBg, borderColor: cardBorder },
              ]}
            >
              {/* Innings header */}
              <View style={styles.inningsHeader}>
                <View
                  style={[
                    styles.inningsBadge,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Text style={styles.inningsBadgeText}>
                    {i === 0 ? "1st" : "2nd"} Innings
                  </Text>
                </View>
                <Text style={[styles.inningsTeamName, { color: colors.text }]}>
                  {inningsData.battingTeam}
                </Text>
              </View>

              {/* Score row */}
              <View style={styles.scoreRow}>
                <View
                  style={[
                    styles.scoreBubble,
                    {
                      backgroundColor: accentBg,
                      borderColor: colors.primaryLight,
                    },
                  ]}
                >
                  <Text style={[styles.scoreBig, { color: colors.primary }]}>
                    {inningsData.totalRuns}/{inningsData.totalWicketsDown}
                  </Text>
                  <Text style={[styles.scoreOvers, { color: accentText }]}>
                    ({inningsData.oversDisplay} overs)
                  </Text>
                </View>
              </View>

              {/* Divider */}
              <View style={[styles.divider, { backgroundColor: cardBorder }]} />

              {/* Top performers */}
              <View style={styles.perfRow}>
                {topBatter && (
                  <View style={styles.perfItem}>
                    <Text style={[styles.perfLabel, { color: mutedText }]}>
                      🏏 Top Bat
                    </Text>
                    <Text style={[styles.perfName, { color: colors.text }]}>
                      {topBatter.name}
                    </Text>
                    <Text style={[styles.perfStat, { color: colors.primary }]}>
                      {topBatter.runs} ({topBatter.balls})
                    </Text>
                  </View>
                )}
                {topBowler && (
                  <View style={styles.perfItem}>
                    <Text style={[styles.perfLabel, { color: mutedText }]}>
                      🎯 Top Bowl
                    </Text>
                    <Text style={[styles.perfName, { color: colors.text }]}>
                      {topBowler.name}
                    </Text>
                    <Text style={[styles.perfStat, { color: colors.primary }]}>
                      {topBowler.wickets}/{topBowler.runs}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}

        {/* ── What's Included ── */}
        <View
          style={[
            styles.includesCard,
            { backgroundColor: cardBg, borderColor: cardBorder },
          ]}
        >
          <Text style={[styles.includesTitle, { color: colors.text }]}>
            {"What's included in the PDF"}
          </Text>
          {[
            { icon: "📄", label: "Cover page with match summary & key stats" },
            { icon: "🏏", label: "Full batting scorecard (R, B, 4s, 6s, SR)" },
            { icon: "🎳", label: "Full bowling scorecard (O, R, W, Econ)" },
            { icon: "➕", label: "Extras breakdown (wides, no-balls, byes)" },
            { icon: "🎯", label: "Fall of wickets with score & over" },
            { icon: "🤝", label: "Partnerships for each innings" },
          ].map((item) => (
            <View key={item.label} style={styles.includesRow}>
              <Text style={styles.includesIcon}>{item.icon}</Text>
              <Text style={[styles.includesText, { color: mutedText }]}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>

        {/* ── Buttons ── */}
        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          onPress={exportPdf}
          disabled={isExporting}
          accessibilityLabel="Generate and share PDF report"
        
  accessibilityRole="button"
>
          <Text style={styles.primaryBtnText}>
            {isExporting ? "Creating PDF..." : "📄 Save & Share PDF"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.outlineBtn,
            { borderColor: cardBorder, backgroundColor: cardBg },
          ]}
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          hitSlop={10}
        
  accessibilityRole="button"
>
          <Text style={[styles.outlineBtnText, { color: mutedText }]}>
            ← Go Back
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ── Notice Modal ── */}
      <Modal
        visible={noticeVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNoticeVisible(false)}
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
              { backgroundColor: cardBg, borderColor: cardBorder },
            ]}
          >
            <Text style={styles.modalIcon}>🏏</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {noticeTitle}
            </Text>
            <Text style={[styles.modalMsg, { color: mutedText }]}>
              {noticeMessage}
            </Text>
            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: colors.primary }]}
              onPress={() => setNoticeVisible(false)}
            
  accessibilityRole="button"
>
              <Text style={styles.modalBtnText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  headerBtnText: { fontSize: 26, fontWeight: "800", lineHeight: 30 },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: { fontSize: 17, fontWeight: "900" },
  headerSub: { fontSize: 12, fontWeight: "600", marginTop: 1 },

  /* Scroll */
  scroll: { padding: 16, paddingBottom: 36, gap: 12 },

  /* Report Banner */
  reportBanner: { borderRadius: 18, borderWidth: 1, overflow: "hidden" },
  reportBannerBar: { height: 4, backgroundColor: "#16A34A" },
  reportBannerBody: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  reportBannerIcon: { fontSize: 32 },
  reportBannerTitle: { fontSize: 15, fontWeight: "800" },
  reportBannerSub: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 3,
    lineHeight: 16,
  },

  /* Innings Card */
  inningsCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    padding: 14,
  },
  inningsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  inningsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  inningsBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  inningsTeamName: { fontSize: 16, fontWeight: "900", flex: 1 },
  scoreRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "center",
  },
  scoreBubble: {
    flex: 1,
    minWidth: 200,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
  },
  scoreBig: { fontSize: 30, fontWeight: "900", letterSpacing: -0.5 },
  scoreOvers: { fontSize: 11, fontWeight: "700", marginTop: 2 },
  scoreStats: { flex: 1, minWidth: 110, gap: 8 },
  statPill: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: "center",
  },
  statLabel: {
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  statValue: { fontSize: 14, fontWeight: "900", marginTop: 2 },
  divider: { height: 1, marginVertical: 12 },
  perfRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  perfItem: { flex: 1, minWidth: 140 },
  perfLabel: { fontSize: 10, fontWeight: "700", marginBottom: 2 },
  perfName: { fontSize: 13, fontWeight: "800" },
  perfStat: { fontSize: 12, fontWeight: "700", marginTop: 1 },

  /* Includes card */
  includesCard: { borderRadius: 18, borderWidth: 1, padding: 14 },
  includesTitle: { fontSize: 14, fontWeight: "800", marginBottom: 10 },
  includesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 5,
  },
  includesIcon: { fontSize: 16, width: 24 },
  includesText: { fontSize: 12, fontWeight: "500", flex: 1 },

  /* Buttons */
  primaryBtn: { borderRadius: 16, paddingVertical: 15, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontSize: 15, fontWeight: "900" },
  outlineBtn: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
  },
  outlineBtnText: { fontSize: 14, fontWeight: "700" },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.75)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "90%",
    alignSelf: "center",
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    alignItems: "center",
  },
  modalIcon: { fontSize: 42, marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: "900", textAlign: "center" },
  modalMsg: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  modalBtn: {
    width: "100%",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 20,
  },
  modalBtnText: { color: "#fff", fontSize: 15, fontWeight: "900" },
});
