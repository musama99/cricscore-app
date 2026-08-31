import { deleteTemporaryFile } from "@/utils/file-cleanup";
import { buildPdfReportHtml } from "@/utils/pdf-report";
import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library";
import * as Print from "expo-print";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useMemo, useRef, useState } from "react";
import {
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
import ViewShot from "react-native-view-shot";

import {
  getHighQualityCaptureSize,
  isValidImageExportLayout,
  type ImageExportLayout,
} from "@/utils/image-export";
import { useAppTheme } from "@/utils/theme-context";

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
  superOverRounds?: SuperOverRound[];
};

type SuperOverRound = {
  round: number;
  battingFirstTeam: string;
  firstInnings: InningsSnapshot;
  secondInnings: InningsSnapshot;
  result: string;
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

type PartnershipStat = {
  pair: string;
  runs: number;
  balls: number;
  team: string;
};

const parseSnapshot = (value: unknown): InningsSnapshot | null => {
  try {
    if (!value) return null;
    const parsed = typeof value === "string" ? JSON.parse(value) : value;

    return parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as InningsSnapshot).balls)
      ? (parsed as InningsSnapshot)
      : null;
  } catch {
    return null;
  }
};

const parseSuperOverRounds = (value: unknown): SuperOverRound[] => {
  try {
    if (!value) return [];
    const parsed = typeof value === "string" ? JSON.parse(value) : value;

    return Array.isArray(parsed)
      ? parsed.filter((item): item is SuperOverRound =>
          Boolean(
            item &&
            typeof item === "object" &&
            parseSnapshot(item.firstInnings) &&
            parseSnapshot(item.secondInnings),
          ),
        )
      : [];
  } catch {
    return [];
  }
};

const oversFromBalls = (legalBalls: number) => {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
};

const getWinningTeam = (
  resultMessage: string,
  inningsList: (InningsSnapshot | null)[],
  superOverRounds: SuperOverRound[] = [],
): string | null => {
  const teams = Array.from(
    new Set(
      inningsList.flatMap((innings) =>
        innings ? [innings.battingTeam, innings.bowlingTeam] : [],
      ),
    ),
  )
    .map((team) => team.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  const messages = [
    resultMessage,
    ...[...superOverRounds].reverse().map((round) => round.result),
  ]
    .map((message) => message.trim().replace(/\.$/, "").toLowerCase())
    .filter(Boolean);

  for (const message of messages) {
    if (message.includes("tied")) continue;

    for (const team of teams) {
      const normalizedTeam = team.toLowerCase();

      if (
        message.startsWith(`${normalizedTeam} won by `) ||
        message === `${normalizedTeam} won the super over` ||
        message.startsWith(`${normalizedTeam} won the super over `)
      ) {
        return team;
      }
    }
  }

  return null;
};

const getBattingStats = (innings: InningsSnapshot): BatterStat[] => {
  const stats: Record<string, BatterStat> = {};

  const ensureBatter = (name?: string) => {
    if (!name) return;
    if (!stats[name]) {
      stats[name] = {
        name,
        team: innings.battingTeam,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
      };
    }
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

    if (!stats[ball.bowler]) {
      stats[ball.bowler] = {
        name: ball.bowler,
        team: innings.bowlingTeam,
        runs: 0,
        legalBalls: 0,
        wickets: 0,
      };
    }

    if (ball.isLegal) stats[ball.bowler].legalBalls += 1;

    if (ball.deliveryType !== "bye" && ball.deliveryType !== "legBye") {
      stats[ball.bowler].runs += ball.teamRuns;
    }

    if (ball.isWicket && ball.wicketType !== "runOut") {
      stats[ball.bowler].wickets += 1;
    }
  });

  return Object.values(stats).sort(
    (a, b) =>
      b.wickets - a.wickets || a.runs - b.runs || b.legalBalls - a.legalBalls,
  );
};

const getHighestPartnership = (
  innings: InningsSnapshot[],
): PartnershipStat | null => {
  let best: PartnershipStat | null = null;

  innings.forEach((item) => {
    const partnerships: Record<string, PartnershipStat> = {};

    item.balls.forEach((ball) => {
      if (!ball.striker || !ball.nonStriker) return;

      const pairNames = [ball.striker, ball.nonStriker].sort();
      const key = pairNames.join(" + ");

      if (!partnerships[key]) {
        partnerships[key] = {
          pair: key,
          runs: 0,
          balls: 0,
          team: item.battingTeam,
        };
      }

      partnerships[key].runs += ball.teamRuns;
      if (ball.isLegal) partnerships[key].balls += 1;
    });

    Object.values(partnerships).forEach((partnership) => {
      if (!best || partnership.runs > best.runs) {
        best = partnership;
      }
    });
  });

  return best;
};

const getPlayerOfMatch = (
  batters: BatterStat[],
  bowlers: BowlerStat[],
  winningTeam: string | null,
): { name: string; detail: string } | null => {
  if (!winningTeam) return null;

  const normalizedWinner = winningTeam.trim().toLowerCase();
  const winningBatters = batters.filter(
    (batter) => batter.team?.trim().toLowerCase() === normalizedWinner,
  );
  const winningBowlers = bowlers.filter(
    (bowler) => bowler.team?.trim().toLowerCase() === normalizedWinner,
  );

  const topBatter = winningBatters[0];
  const bestBowler = winningBowlers[0];

  if (!topBatter && !bestBowler) return null;

  if (!bestBowler) {
    return {
      name: `${topBatter.name} (${topBatter.team})`,
      detail: `${topBatter.runs} (${topBatter.balls})`,
    };
  }

  if (!topBatter) {
    return {
      name: `${bestBowler.name} (${bestBowler.team})`,
      detail: `${bestBowler.wickets}/${bestBowler.runs} (${oversFromBalls(bestBowler.legalBalls)})`,
    };
  }

  const batterImpact = topBatter.runs;
  const bowlerImpact = bestBowler.wickets * 25 - bestBowler.runs * 0.2;

  if (bowlerImpact > batterImpact) {
    return {
      name: `${bestBowler.name} (${bestBowler.team})`,
      detail: `${bestBowler.wickets}/${bestBowler.runs} (${oversFromBalls(bestBowler.legalBalls)})`,
    };
  }

  return {
    name: `${topBatter.name} (${topBatter.team})`,
    detail: `${topBatter.runs} (${topBatter.balls})`,
  };
};

export default function MatchSummaryScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const viewShotRef = useRef<any>(null);
  const summaryExportLayoutRef = useRef<ImageExportLayout>({
    width: 0,
    height: 0,
  });

  const [noticeVisible, setNoticeVisible] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [noticeCanOpenSettings, setNoticeCanOpenSettings] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const matchName = String(params.matchName || "Match");
  const resultMessage = String(
    params.matchResultMessage || "Match completed.",
  ).replace(/\.$/, "");

  const firstInnings = useMemo(
    () => parseSnapshot(params.firstInningsData),
    [params.firstInningsData],
  );
  const secondInnings = useMemo(
    () => parseSnapshot(params.secondInningsData),
    [params.secondInningsData],
  );

  const superOverRounds = useMemo(() => {
    const explicitRounds = parseSuperOverRounds(params.superOverRounds);

    return explicitRounds.length > 0
      ? explicitRounds
      : parseSuperOverRounds(secondInnings?.superOverRounds);
  }, [params.superOverRounds, secondInnings?.superOverRounds]);

  const innings = useMemo(
    () => [firstInnings, secondInnings].filter(Boolean) as InningsSnapshot[],
    [firstInnings, secondInnings],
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

  const allBatters = useMemo(
    () => [...firstBatters, ...secondBatters].sort((a, b) => b.runs - a.runs),
    [firstBatters, secondBatters],
  );
  const allBowlers = useMemo(
    () =>
      [...firstBowlers, ...secondBowlers].sort(
        (a, b) => b.wickets - a.wickets || a.runs - b.runs,
      ),
    [firstBowlers, secondBowlers],
  );

  const highestPartnership = useMemo(
    () => getHighestPartnership(innings),
    [innings],
  );
  const winningTeam = useMemo(
    () =>
      getWinningTeam(
        resultMessage,
        [firstInnings, secondInnings],
        superOverRounds,
      ),
    [firstInnings, resultMessage, secondInnings, superOverRounds],
  );
  const playerOfMatch = useMemo(
    () => getPlayerOfMatch(allBatters, allBowlers, winningTeam),
    [allBatters, allBowlers, winningTeam],
  );

  const showNotice = (
    title: string,
    message: string,
    canOpenSettings = false,
  ) => {
    setNoticeTitle(title);
    setNoticeMessage(message);
    setNoticeCanOpenSettings(canOpenSettings);
    setNoticeVisible(true);
  };

  const closeNotice = () => {
    setNoticeVisible(false);
    setNoticeCanOpenSettings(false);
  };

  const openAppSettings = async () => {
    closeNotice();

    try {
      await Linking.openSettings();
    } catch {
      showNotice(
        "Settings Unavailable",
        "Could not open app settings. Please open Android Settings and allow photo access for CricScore.",
      );
    }
  };

  const captureSummaryImage = async () => {
    if (!viewShotRef.current?.capture) {
      throw new Error("Summary view is not ready yet.");
    }

    const exportLayout = summaryExportLayoutRef.current;
    const captureSize = isValidImageExportLayout(exportLayout)
      ? getHighQualityCaptureSize(exportLayout, 1440, 16000, 20_000_000)
      : null;

    return viewShotRef.current.capture({
      format: "png",
      quality: 1,
      result: "tmpfile",
      ...(captureSize
        ? {
            width: captureSize.width,
            height: captureSize.height,
          }
        : {}),
    });
  };

  const shareSummaryImage = async () => {
    if (isSharing) return;

    let uri: string | null = null;
    setIsSharing(true);

    try {
      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        showNotice(
          "Sharing Unavailable",
          "Sharing is not available on this device.",
        );
        return;
      }

      const capturedUri = await captureSummaryImage();

      if (!capturedUri) {
        throw new Error("Summary capture did not return a file.");
      }

      uri = capturedUri;
      await Sharing.shareAsync(capturedUri, {
        dialogTitle: `${matchName} Summary`,
        mimeType: "image/png",
      });
    } catch {
      showNotice(
        "Share Failed",
        "Could not share the match summary image. Please try again.",
      );
    } finally {
      await deleteTemporaryFile(uri);
      setIsSharing(false);
    }
  };

  const saveSummaryImage = async () => {
    if (isSaving) return;

    let uri: string | null = null;
    setIsSaving(true);

    try {
      const permission = await MediaLibrary.requestPermissionsAsync(true, [
        "photo",
      ]);

      if (!permission.granted) {
        if (permission.canAskAgain === false) {
          showNotice(
            "Permission Blocked",
            "Photo access is blocked for CricScore. Open app settings, allow photo access, and then try saving the summary again.",
            true,
          );
        } else {
          showNotice(
            "Permission Required",
            "Please allow photo access to save the summary image.",
          );
        }

        return;
      }

      const capturedUri = await captureSummaryImage();

      if (!capturedUri) {
        throw new Error("Summary capture did not return a file.");
      }

      uri = capturedUri;
      await MediaLibrary.saveToLibraryAsync(capturedUri);
      showNotice(
        "Image Saved",
        "Match summary image has been saved to your gallery.",
      );
    } catch {
      showNotice(
        "Save Failed",
        "Could not save the image. Please check photo/gallery permission and try again.",
      );
    } finally {
      await deleteTemporaryFile(uri);
      setIsSaving(false);
    }
  };

  const exportPdf = async () => {
    if (!firstInnings || isSharing) {
      if (!firstInnings) {
        showNotice("PDF Unavailable", "Innings data is not ready yet.");
      }
      return;
    }

    let generatedUri: string | null = null;
    let sharedUri: string | null = null;
    setIsSharing(true);

    try {
      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        showNotice(
          "Sharing Unavailable",
          "Sharing is not available on this device.",
        );
        return;
      }

      const html = buildPdfReportHtml({
        matchName,
        resultMessage,
        firstInnings,
        secondInnings,
        superOverRounds,
      });
      const result = await Print.printToFileAsync({ html });
      generatedUri = result.uri;

      const safeName = matchName.replace(/[^a-zA-Z0-9_\-]/g, "_");
      sharedUri = `${FileSystem.cacheDirectory}${safeName}_MatchReport.pdf`;
      await FileSystem.copyAsync({ from: generatedUri, to: sharedUri });

      await Sharing.shareAsync(sharedUri, {
        dialogTitle: `${safeName}_MatchReport.pdf`,
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
      });
    } catch {
      showNotice("Export Failed", "Unable to generate PDF. Please try again.");
    } finally {
      await deleteTemporaryFile(sharedUri);
      await deleteTemporaryFile(generatedUri);
      setIsSharing(false);
    }
  };

  const openMatchPoster = () => {
    if (!firstInnings || !secondInnings) {
      showNotice(
        "Poster Unavailable",
        "Match poster is available after the full match is completed.",
      );
      return;
    }

    router.push({
      pathname: "/match-poster",
      params: {
        matchName,
        matchResultMessage: resultMessage,
        firstInningsData: JSON.stringify(firstInnings),
        secondInningsData: JSON.stringify({
          ...secondInnings,
          superOverRounds,
        }),
        superOverRounds: JSON.stringify(superOverRounds),
      },
    });
  };

  const goToFullScorecard = () => {
    const scorecardInnings = secondInnings || firstInnings;
    if (!scorecardInnings) return;

    router.push({
      pathname: "/scorecard",
      params: {
        matchName,
        from: "match-summary",
        battingTeam: scorecardInnings.battingTeam,
        bowlingTeam: scorecardInnings.bowlingTeam,
        totalRuns: String(scorecardInnings.totalRuns),
        totalWicketsDown: String(scorecardInnings.totalWicketsDown),
        oversDisplay: scorecardInnings.oversDisplay,
        crr: scorecardInnings.crr,
        extras: String(scorecardInnings.extras),
        totalOvers: String(scorecardInnings.totalOvers),
        totalWickets: String(scorecardInnings.totalWickets),
        striker: scorecardInnings.striker,
        nonStriker: scorecardInnings.nonStriker,
        currentBowler: scorecardInnings.currentBowler,
        balls: JSON.stringify(scorecardInnings.balls),
        innings: secondInnings ? "2" : "1",
        target: scorecardInnings.target ? String(scorecardInnings.target) : "",
        firstInningsData: firstInnings ? JSON.stringify(firstInnings) : "",
        secondInningsData: secondInnings
          ? JSON.stringify({ ...secondInnings, superOverRounds })
          : "",
        originalFirstInningsData: firstInnings
          ? JSON.stringify(firstInnings)
          : "",
        originalSecondInningsData: secondInnings
          ? JSON.stringify({ ...secondInnings, superOverRounds })
          : "",
        superOverRounds: JSON.stringify(superOverRounds),
        isMatchOver: "true",
        matchResultMessage: resultMessage,
      },
    });
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.customHeader,
          {
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          accessibilityRole="button"
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          hitSlop={10}
        >
          <Text style={[styles.headerBtnText, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Match Summary
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.muted }]}>
            {matchName}
          </Text>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.replace("/home")}
          accessibilityLabel="Go home"
          hitSlop={10}
        >
          <Text style={[styles.homeText, { color: colors.text }]}>⌂</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            width: "100%",
            maxWidth: 1100,
            alignSelf: "center",
            backgroundColor: colors.background,
          },
        ]}
      >
        <ViewShot
          ref={viewShotRef}
          options={{ format: "png", quality: 1, result: "tmpfile" }}
          style={[styles.captureWrap, { backgroundColor: colors.background }]}
          onLayout={(event) => {
            summaryExportLayoutRef.current = event.nativeEvent.layout;
          }}
        >
          <View
            style={[
              styles.tvHeaderCard,
              {
                backgroundColor: isDark ? "#052E16" : "#DCFCE7",
                borderColor: colors.primaryLight,
              },
            ]}
          >
            <View>
              <Text
                style={[
                  styles.tvHeaderTitle,
                  { color: isDark ? "#FFFFFF" : "#14532D" },
                ]}
              >
                MATCH SUMMARY
              </Text>
              <Text
                style={[
                  styles.tvHeaderSubtitle,
                  { color: isDark ? "#BBF7D0" : "#166534" },
                ]}
              >
                {matchName}
              </Text>
            </View>
            <View
              style={[styles.trophyBadge, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.trophyText}>🏆</Text>
            </View>
          </View>

          {firstInnings && (
            <InningsSummaryCard
              innings={firstInnings}
              batters={firstBatters.slice(0, 3)}
              bowlers={firstBowlers.slice(0, 3)}
              colors={colors}
              isDark={isDark}
            />
          )}

          {secondInnings && (
            <InningsSummaryCard
              innings={secondInnings}
              batters={secondBatters.slice(0, 3)}
              bowlers={secondBowlers.slice(0, 3)}
              colors={colors}
              isDark={isDark}
            />
          )}

          {superOverRounds.length > 0 ? (
            <View
              style={[
                styles.superOverSection,
                {
                  backgroundColor: isDark ? "#1E1B4B" : "#F5F3FF",
                  borderColor: isDark ? "#7C3AED" : "#C4B5FD",
                },
              ]}
            >
              <Text
                style={[
                  styles.superOverSectionTitle,
                  { color: isDark ? "#DDD6FE" : "#5B21B6" },
                ]}
              >
                ⚡ SUPER OVER
              </Text>

              {superOverRounds.map((round) => {
                const firstSuperBatters = getBattingStats(round.firstInnings);
                const firstSuperBowlers = getBowlingStats(round.firstInnings);
                const secondSuperBatters = getBattingStats(round.secondInnings);
                const secondSuperBowlers = getBowlingStats(round.secondInnings);

                return (
                  <View key={`super-over-${round.round}`}>
                    <View style={styles.superOverRoundHeader}>
                      <Text
                        style={[
                          styles.superOverRoundTitle,
                          { color: colors.text },
                        ]}
                      >
                        Round {round.round}
                      </Text>
                      <Text
                        style={[
                          styles.superOverRoundResult,
                          { color: colors.primaryLight },
                        ]}
                        numberOfLines={2}
                      >
                        {round.result}
                      </Text>
                    </View>

                    <InningsSummaryCard
                      title={`Super Over ${round.round} · 1st Innings`}
                      innings={round.firstInnings}
                      batters={firstSuperBatters.slice(0, 3)}
                      bowlers={firstSuperBowlers.slice(0, 3)}
                      colors={colors}
                      isDark={isDark}
                    />
                    <InningsSummaryCard
                      title={`Super Over ${round.round} · Chase`}
                      innings={round.secondInnings}
                      batters={secondSuperBatters.slice(0, 3)}
                      bowlers={secondSuperBowlers.slice(0, 3)}
                      colors={colors}
                      isDark={isDark}
                    />
                  </View>
                );
              })}
            </View>
          ) : null}

          <View
            style={[
              styles.resultBanner,
              {
                backgroundColor: isDark ? "#14532D" : "#BBF7D0",
                borderColor: colors.primaryLight,
              },
            ]}
          >
            <Text
              style={[
                styles.resultBannerText,
                { color: isDark ? "#FFFFFF" : "#14532D" },
              ]}
            >
              {resultMessage} 🏆
            </Text>
          </View>

          <View style={styles.awardsRow}>
            <InfoCard
              label="Player of the Match"
              value={playerOfMatch?.name || "-"}
              detail={playerOfMatch?.detail || "-"}
              icon="⭐"
              colors={colors}
              isDark={isDark}
            />
            <InfoCard
              label="Best Bowling"
              value={
                allBowlers[0]
                  ? `${allBowlers[0].name} (${allBowlers[0].team})`
                  : "-"
              }
              detail={
                allBowlers[0]
                  ? `${allBowlers[0].wickets}/${allBowlers[0].runs} (${oversFromBalls(allBowlers[0].legalBalls)})`
                  : "-"
              }
              icon="🎯"
              colors={colors}
              isDark={isDark}
            />
          </View>

          <View style={styles.comparisonRow}>
            <InfoCard
              label="Most Runs"
              value={
                allBatters[0]
                  ? `${allBatters[0].name} (${allBatters[0].team})`
                  : "-"
              }
              detail={
                allBatters[0]
                  ? `${allBatters[0].runs} (${allBatters[0].balls})`
                  : "-"
              }
              icon="🏏"
              colors={colors}
              isDark={isDark}
            />
            <InfoCard
              label="Highest Partnership"
              value={highestPartnership?.pair || "-"}
              detail={
                highestPartnership
                  ? `${highestPartnership.runs} runs (${highestPartnership.balls} balls)`
                  : "-"
              }
              icon="🤝"
              colors={colors}
              isDark={isDark}
            />
          </View>
        </ViewShot>

        {/* Row 1: Share · Save · Export PDF */}
        <View style={styles.exportActionsRow}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[
              styles.thirdButton,
              { backgroundColor: colors.primary },
              isSharing && styles.disabledButton,
            ]}
            onPress={shareSummaryImage}
            disabled={isSharing}
            accessibilityLabel="Share match summary image"
            accessibilityState={{ disabled: isSharing }}
          >
            <Text
              style={styles.thirdButtonText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              allowFontScaling={false}
            >
              📤 Share
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={[
              styles.thirdButton,
              { backgroundColor: colors.primary },
              isSaving && styles.disabledButton,
            ]}
            onPress={saveSummaryImage}
            disabled={isSaving}
            accessibilityLabel="Save match summary image"
            accessibilityState={{ disabled: isSaving }}
          >
            <Text
              style={styles.thirdButtonText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              allowFontScaling={false}
            >
              💾 Save
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={[
              styles.thirdButton,
              { backgroundColor: "#DC2626" },
              isSharing && styles.disabledButton,
            ]}
            onPress={exportPdf}
            disabled={isSharing}
            accessibilityLabel="Share match report PDF"
            accessibilityState={{ disabled: isSharing }}
          >
            <Text
              style={styles.thirdButtonText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              allowFontScaling={false}
            >
              📄 PDF
            </Text>
          </TouchableOpacity>
        </View>

        {/* Row 2: Match Poster (full width, highlighted) */}
        {firstInnings && secondInnings ? (
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.primaryButton, { backgroundColor: "#7C3AED" }]}
            onPress={openMatchPoster}
          >
            <Text
              style={styles.primaryButtonText}
              numberOfLines={1}
              allowFontScaling={false}
            >
              🖼 Generate Match Poster
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Row 3: Scorecard · Home */}
        <View style={styles.secondActionsRow}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.halfButton, { backgroundColor: "#D97706" }]}
            onPress={goToFullScorecard}
          >
            <Text
              style={styles.primaryButtonText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              allowFontScaling={false}
            >
              📊 Scorecard
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.halfButton, { backgroundColor: "#0284C7" }]}
            onPress={() => router.replace("/home")}
            accessibilityLabel="Go home"
          >
            <Text
              style={styles.primaryButtonText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              allowFontScaling={false}
            >
              🏠 Home
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={noticeVisible}
        transparent
        animationType="fade"
        onRequestClose={closeNotice}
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
            <Text style={styles.modalIcon}>🏏</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {noticeTitle}
            </Text>
            <Text style={[styles.modalMessage, { color: colors.muted }]}>
              {noticeMessage}
            </Text>

            {noticeCanOpenSettings ? (
              <>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[
                    styles.modalButton,
                    { backgroundColor: colors.primary },
                  ]}
                  onPress={openAppSettings}
                >
                  <Text style={styles.modalButtonText}>Open Settings</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityRole="button"
                  style={[
                    styles.modalButton,
                    {
                      marginTop: 10,
                      backgroundColor: colors.screen,
                      borderColor: colors.border,
                      borderWidth: 1,
                    },
                  ]}
                  onPress={closeNotice}
                >
                  <Text
                    style={[styles.modalButtonText, { color: colors.text }]}
                  >
                    Not Now
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.modalButton,
                  { backgroundColor: colors.primary },
                ]}
                onPress={closeNotice}
              >
                <Text style={styles.modalButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function InningsSummaryCard({
  title,
  innings,
  batters,
  bowlers,
  colors,
  isDark,
}: {
  title?: string;
  innings: InningsSnapshot;
  batters: BatterStat[];
  bowlers: BowlerStat[];
  colors: ReturnType<typeof useAppTheme>["colors"];
  isDark: boolean;
}) {
  return (
    <View
      style={[
        styles.inningsCard,
        { backgroundColor: colors.screen, borderColor: colors.border },
      ]}
    >
      <View style={[styles.inningsHeader, { backgroundColor: colors.primary }]}>
        <View style={styles.inningsHeadingWrap}>
          {title ? (
            <Text style={styles.inningsKicker} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
          <Text style={styles.inningsTitle} numberOfLines={1}>
            {innings.battingTeam}
          </Text>
        </View>
        <View style={styles.inningsScoreWrap}>
          <Text style={styles.inningsOvers}>Overs {innings.oversDisplay}</Text>
          <Text style={styles.inningsScore}>
            {innings.totalRuns}-{innings.totalWicketsDown}
          </Text>
        </View>
      </View>

      <View style={styles.summaryColumns}>
        <View style={styles.summaryColumn}>
          <Text style={[styles.columnTitle, { color: colors.muted }]}>
            Top Batters
          </Text>
          {batters.length === 0 ? (
            <SummaryEmpty colors={colors} />
          ) : (
            batters.map((batter, index) => (
              <SummaryRow
                key={`${batter.name}-${index}`}
                name={batter.name}
                main={String(batter.runs)}
                sub={String(batter.balls)}
                colors={colors}
                isDark={isDark}
              />
            ))
          )}
        </View>

        <View style={styles.summaryColumn}>
          <Text style={[styles.columnTitle, { color: colors.muted }]}>
            Top Bowlers
          </Text>
          {bowlers.length === 0 ? (
            <SummaryEmpty colors={colors} />
          ) : (
            bowlers.map((bowler, index) => (
              <SummaryRow
                key={`${bowler.name}-${index}`}
                name={bowler.name}
                main={`${bowler.wickets}-${bowler.runs}`}
                sub={oversFromBalls(bowler.legalBalls)}
                colors={colors}
                isDark={isDark}
              />
            ))
          )}
        </View>
      </View>
    </View>
  );
}

function SummaryRow({
  name,
  main,
  sub,
  colors,
  isDark,
}: {
  name: string;
  main: string;
  sub: string;
  colors: ReturnType<typeof useAppTheme>["colors"];
  isDark: boolean;
}) {
  return (
    <View
      style={[
        styles.summaryRow,
        { backgroundColor: isDark ? "#1E293B" : "#F8FAFC" },
      ]}
    >
      <Text
        style={[styles.summaryName, { color: colors.text }]}
        numberOfLines={1}
      >
        {name}
      </Text>
      <View style={styles.summaryNumbers}>
        <Text style={[styles.summaryMain, { color: colors.text }]}>{main}</Text>
        <Text style={[styles.summarySub, { color: colors.muted }]}>{sub}</Text>
      </View>
    </View>
  );
}

function SummaryEmpty({
  colors,
}: {
  colors: ReturnType<typeof useAppTheme>["colors"];
}) {
  return (
    <Text style={[styles.emptyText, { color: colors.muted }]}>No data</Text>
  );
}

function InfoCard({
  label,
  value,
  detail,
  icon,
  colors,
  isDark,
}: {
  label: string;
  value: string;
  detail: string;
  icon: string;
  colors: ReturnType<typeof useAppTheme>["colors"];
  isDark: boolean;
}) {
  return (
    <View
      style={[
        styles.infoCard,
        { backgroundColor: colors.screen, borderColor: colors.border },
      ]}
    >
      <View
        style={[
          styles.infoIconWrap,
          { backgroundColor: isDark ? "#1E293B" : "#DCFCE7" },
        ]}
      >
        <Text style={styles.infoIcon}>{icon}</Text>
      </View>
      <Text style={[styles.infoLabel, { color: colors.muted }]}>{label}</Text>
      <Text
        style={[styles.infoValue, { color: colors.text }]}
        numberOfLines={2}
      >
        {value}
      </Text>
      <Text style={[styles.infoDetail, { color: colors.primaryLight }]}>
        {detail}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  customHeader: {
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
    lineHeight: 32,
    fontWeight: "800",
  },
  homeText: {
    fontSize: 20,
    fontWeight: "800",
  },
  headerTitleWrap: {
    alignItems: "center",
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "900",
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
  },
  container: {
    padding: 14,
    paddingBottom: 32,
  },
  tvHeaderCard: {
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tvHeaderTitle: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  tvHeaderSubtitle: {
    fontSize: 12,
    fontWeight: "800",
    marginTop: 3,
    textTransform: "uppercase",
  },
  trophyBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  trophyText: {
    fontSize: 24,
  },
  inningsCard: {
    borderRadius: 18,
    borderWidth: 1,
    marginTop: 14,
    overflow: "hidden",
  },
  inningsHeader: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inningsHeadingWrap: {
    flex: 1,
    minWidth: 0,
  },
  inningsKicker: {
    color: "#DCFCE7",
    fontSize: 9,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  superOverSection: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    marginTop: 14,
  },
  superOverSectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.8,
  },
  superOverRoundHeader: {
    marginTop: 12,
    alignItems: "center",
  },
  superOverRoundTitle: {
    fontSize: 13,
    fontWeight: "900",
  },
  superOverRoundResult: {
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 3,
  },
  inningsTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
  },
  inningsScoreWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  inningsOvers: {
    color: "#DCFCE7",
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  inningsScore: {
    backgroundColor: "#7F1D1D",
    color: "#FFFFFF",
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 17,
    fontWeight: "900",
  },
  summaryColumns: {
    flexDirection: "row",
    gap: 10,
    padding: 12,
  },
  summaryColumn: {
    flex: 1,
  },
  columnTitle: {
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 7,
  },
  summaryRow: {
    minHeight: 36,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 7,
    marginBottom: 6,
    flexDirection: "row",
    alignItems: "center",
  },
  summaryName: {
    flex: 1,
    fontSize: 11,
    fontWeight: "900",
  },
  summaryNumbers: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
    marginLeft: 5,
  },
  summaryMain: {
    fontSize: 14,
    fontWeight: "900",
  },
  summarySub: {
    fontSize: 10,
    fontWeight: "800",
  },
  emptyText: {
    fontSize: 12,
    fontWeight: "700",
    paddingVertical: 8,
  },
  resultBanner: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 12,
    marginTop: 14,
    alignItems: "center",
  },
  resultBannerText: {
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
  },
  awardsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  comparisonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  infoCard: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  infoIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  infoIcon: {
    fontSize: 20,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  infoValue: {
    fontSize: 13,
    fontWeight: "900",
    marginTop: 6,
    minHeight: 32,
  },
  infoDetail: {
    fontSize: 14,
    fontWeight: "900",
    marginTop: 6,
  },
  captureWrap: {
    borderRadius: 18,
    marginHorizontal: -14,
    marginTop: -14,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 18,
  },
  exportActionsRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
    marginTop: 16,
  },
  thirdButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  thirdButtonText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  disabledButton: {
    opacity: 0.62,
  },
  secondActionsRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
    marginTop: 12,
  },
  halfButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 50,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  halfButtonPlaceholder: {
    flex: 1,
  },
  exportButton: {
    flex: 1,
    minWidth: 0,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  exportButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "900",
    textAlign: "center",
  },
  saveButton: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "900",
    textAlign: "center",
  },
  primaryButton: {
    width: "100%",
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  primaryButtonText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  outlineButton: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 12,
  },
  outlineButtonText: {
    fontSize: 15,
    fontWeight: "900",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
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
  modalButton: {
    width: "100%",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 20,
  },
  modalButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
});
