import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Svg, {
  Circle,
  Line,
  Polyline,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { captureRef } from "react-native-view-shot";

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
  prevStriker: string;
  prevNonStriker: string;
  prevBowler: string;
  nextStriker: string;
  nextNonStriker: string;
  dismissedPlayer?: string;
  wicketType?: WicketType;
  wicketHelper?: string;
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

type BatterScore = {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dismissal: string;
  isNotOut: boolean;
};

type BowlerScore = {
  name: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  maidens: number;
  economy: string;
  overs: string;
};

type OverScore = {
  over: number;
  runs: number;
  wickets: number;
};

type ScorecardSection = "analytics" | "overs" | "scorecard";

type OverBreakdown = {
  over: number;
  bowler: string;
  runs: number;
  wickets: number;
  balls: Ball[];
  legalBalls: number;
};

type RetiredPlayer = {
  name: string;
  reason: "Injury" | "Illness" | "Retired Hurt";
};

type WormPoint = {
  over: string;
  overValue: number;
  runs: number;
  wickets: number;
};

type PartnershipScore = {
  id: string;
  playerOne: string;
  playerTwo: string;
  playerOneRuns: number;
  playerTwoRuns: number;
  playerOneBalls: number;
  playerTwoBalls: number;
  runs: number;
  balls: number;
  wickets: number;
  endedBy: string;
};

function getChartYAxisMax(value: number, minValue: number) {
  const safeValue = Math.max(minValue, value);
  const step = safeValue <= 20 ? 5 : safeValue <= 50 ? 10 : 20;
  return Math.ceil(safeValue / step) * step;
}

function shouldShowXAxisLabel(index: number, total: number) {
  if (total <= 10) return true;
  const interval = Math.ceil(total / 10);
  return index === 0 || index === total - 1 || index % interval === 0;
}

function ManhattanChart({
  data,
  chartWidth,
}: {
  data: OverScore[];
  chartWidth: number;
}) {
  const { colors, isDark } = useAppTheme();
  const chartCardStyle = [
    styles.chartCard,
    {
      width: chartWidth,
      backgroundColor: colors.screen,
      borderColor: colors.border,
    },
  ];
  const chartTextColor = colors.text;
  const chartMutedColor = colors.muted;
  const chartGridColor = isDark ? "#1E293B" : "#E2E8F0";
  const chartAxisColor = isDark ? "#334155" : "#CBD5E1";

  if (data.length === 0) {
    return (
      <View style={chartCardStyle}>
        <Text style={[styles.chartTitle, { color: chartTextColor }]}>
          Runs scored in each over
        </Text>
        <Text style={[styles.emptyText, { color: chartMutedColor }]}>
          No over data yet
        </Text>
      </View>
    );
  }

  const chartHeight = 180;
  const chartPaddingTop = 34;
  const chartPaddingBottom = 34;
  const chartPaddingLeft = 42;
  const chartPaddingRight = 12;
  const svgWidth = Math.max(chartWidth - 24, 256);
  const plotHeight = chartHeight - chartPaddingTop - chartPaddingBottom;
  const plotWidth = svgWidth - chartPaddingLeft - chartPaddingRight;
  const maxRuns = Math.max(1, ...data.map((item) => item.runs));
  const yAxisMax = getChartYAxisMax(maxRuns, 6);
  const yTicks = [0, Math.ceil(yAxisMax / 2), yAxisMax];
  const baselineY = chartHeight - chartPaddingBottom;
  const cellWidth = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.max(4, Math.min(24, cellWidth * 0.58));
  const xFontSize = data.length > 24 ? 7 : data.length > 14 ? 8 : 10;

  return (
    <View style={chartCardStyle}>
      <Text style={[styles.chartTitle, { color: chartTextColor }]}>
        Runs scored in each over
      </Text>

      <Svg width={svgWidth} height={chartHeight}>
        {yTicks.map((tick) => {
          const tickY = baselineY - (tick / yAxisMax) * plotHeight;
          return (
            <React.Fragment key={`manhattan-y-${tick}`}>
              <Line
                x1={chartPaddingLeft - 8}
                y1={tickY}
                x2={svgWidth - chartPaddingRight}
                y2={tickY}
                stroke={tick === 0 ? chartAxisColor : chartGridColor}
                strokeWidth="1"
              />
              <SvgText
                x={chartPaddingLeft - 14}
                y={tickY + 4}
                fill={chartMutedColor}
                fontSize="10"
                fontWeight="700"
                textAnchor="end"
              >
                {tick}
              </SvgText>
            </React.Fragment>
          );
        })}

        <Line
          x1={chartPaddingLeft - 8}
          y1={chartPaddingTop}
          x2={chartPaddingLeft - 8}
          y2={baselineY}
          stroke={chartAxisColor}
          strokeWidth="1"
        />

        {data.map((item, index) => {
          const x =
            chartPaddingLeft + index * cellWidth + (cellWidth - barWidth) / 2;
          const barHeight = Math.max(3, (item.runs / yAxisMax) * plotHeight);
          const y = baselineY - barHeight;
          const wicketY = Math.max(chartPaddingTop + 7, y - 14);
          const showLabel = shouldShowXAxisLabel(index, data.length);
          const showRunLabel =
            data.length <= 24 || item.wickets > 0 || item.runs === maxRuns;
          const runsLabelY =
            item.wickets > 0
              ? Math.min(baselineY - 4, y + Math.max(12, barHeight / 2))
              : Math.max(chartPaddingTop + 10, y - 5);

          return (
            <React.Fragment key={`over-${item.over}`}>
              <Rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={Math.min(5, barWidth / 2)}
                fill="#22C55E"
              />

              {showRunLabel ? (
                <SvgText
                  x={x + barWidth / 2}
                  y={runsLabelY}
                  fill={
                    item.wickets > 0 && barHeight > 18
                      ? "#020617"
                      : chartMutedColor
                  }
                  fontSize={data.length > 20 ? "7" : "10"}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {item.runs}
                </SvgText>
              ) : null}

              {item.wickets > 0 && (
                <>
                  <Circle
                    cx={x + barWidth / 2}
                    cy={wicketY}
                    r={item.wickets > 1 ? 7 : 5}
                    fill="#DC2626"
                  />
                  <SvgText
                    x={x + barWidth / 2}
                    y={wicketY + 3}
                    fill="#FFFFFF"
                    fontSize="7"
                    fontWeight="900"
                    textAnchor="middle"
                  >
                    {item.wickets > 1 ? `W${item.wickets}` : "W"}
                  </SvgText>
                </>
              )}

              {showLabel ? (
                <SvgText
                  x={x + barWidth / 2}
                  y={chartHeight - 9}
                  fill={chartMutedColor}
                  fontSize={String(xFontSize)}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {item.over}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

function WormChart({
  data,
  chartWidth,
}: {
  data: WormPoint[];
  chartWidth: number;
}) {
  const { colors, isDark } = useAppTheme();
  const chartCardStyle = [
    styles.chartCard,
    {
      width: chartWidth,
      backgroundColor: colors.screen,
      borderColor: colors.border,
    },
  ];
  const chartTextColor = colors.text;
  const chartMutedColor = colors.muted;
  const chartGridColor = isDark ? "#1E293B" : "#E2E8F0";
  const chartAxisColor = isDark ? "#334155" : "#CBD5E1";

  if (data.length === 0) {
    return (
      <View style={chartCardStyle}>
        <Text style={[styles.chartTitle, { color: chartTextColor }]}>
          Match progression
        </Text>
        <Text style={[styles.emptyText, { color: chartMutedColor }]}>
          No progression data yet
        </Text>
      </View>
    );
  }

  const chartHeight = 180;
  const chartPaddingTop = 34;
  const chartPaddingBottom = 34;
  const chartPaddingLeft = 42;
  const chartPaddingRight = 12;
  const svgWidth = Math.max(chartWidth - 24, 256);
  const plotHeight = chartHeight - chartPaddingTop - chartPaddingBottom;
  const plotWidth = svgWidth - chartPaddingLeft - chartPaddingRight;
  const maxRuns = Math.max(1, ...data.map((item) => item.runs));
  const yAxisMax = getChartYAxisMax(maxRuns, 10);
  const yTicks = [0, Math.ceil(yAxisMax / 2), yAxisMax];
  const baselineY = chartHeight - chartPaddingBottom;
  const pointGap = data.length <= 1 ? 0 : plotWidth / (data.length - 1);
  const xFontSize = data.length > 24 ? 7 : data.length > 14 ? 8 : 10;

  const getX = (index: number) =>
    data.length <= 1
      ? chartPaddingLeft + plotWidth / 2
      : chartPaddingLeft + index * pointGap;

  const points = data
    .map((item, index) => {
      const x = getX(index);
      const y = baselineY - (item.runs / yAxisMax) * plotHeight;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <View style={chartCardStyle}>
      <Text style={[styles.chartTitle, { color: chartTextColor }]}>
        Match progression
      </Text>

      <Svg width={svgWidth} height={chartHeight}>
        {yTicks.map((tick) => {
          const tickY = baselineY - (tick / yAxisMax) * plotHeight;
          return (
            <React.Fragment key={`worm-y-${tick}`}>
              <Line
                x1={chartPaddingLeft - 10}
                y1={tickY}
                x2={svgWidth - chartPaddingRight}
                y2={tickY}
                stroke={tick === 0 ? chartAxisColor : chartGridColor}
                strokeWidth="1"
              />
              <SvgText
                x={chartPaddingLeft - 16}
                y={tickY + 4}
                fill={chartMutedColor}
                fontSize="10"
                fontWeight="700"
                textAnchor="end"
              >
                {tick}
              </SvgText>
            </React.Fragment>
          );
        })}

        <Line
          x1={chartPaddingLeft - 10}
          y1={chartPaddingTop}
          x2={chartPaddingLeft - 10}
          y2={baselineY}
          stroke={chartAxisColor}
          strokeWidth="1"
        />

        <Polyline
          points={points}
          fill="none"
          stroke="#22C55E"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {data.map((item, index) => {
          const x = getX(index);
          const y = baselineY - (item.runs / yAxisMax) * plotHeight;
          const wicketY = Math.max(chartPaddingTop + 7, y - 15);
          const showLabel = shouldShowXAxisLabel(index, data.length);
          const showRunLabel =
            data.length <= 18 || item.wickets > 0 || item.runs === maxRuns;
          const runsLabelY = Math.min(baselineY - 4, y + 17);

          return (
            <React.Fragment key={`worm-${item.over}-${index}`}>
              <Circle
                cx={x}
                cy={y}
                r={data.length > 24 ? 2.5 : 4}
                fill="#22C55E"
              />

              {item.wickets > 0 && (
                <>
                  <Circle
                    cx={x}
                    cy={wicketY}
                    r={item.wickets > 1 ? 7 : 5}
                    fill="#DC2626"
                  />
                  <SvgText
                    x={x}
                    y={wicketY + 3}
                    fill="#FFFFFF"
                    fontSize="7"
                    fontWeight="900"
                    textAnchor="middle"
                  >
                    {item.wickets > 1 ? `W${item.wickets}` : "W"}
                  </SvgText>
                </>
              )}

              {showRunLabel ? (
                <SvgText
                  x={x}
                  y={runsLabelY}
                  fill={chartMutedColor}
                  fontSize={data.length > 20 ? "7" : "10"}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {item.runs}
                </SvgText>
              ) : null}

              {showLabel ? (
                <SvgText
                  x={x}
                  y={chartHeight - 9}
                  fill={chartMutedColor}
                  fontSize={String(xFontSize)}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {item.over}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

const oversFromBalls = (legalBalls: number) => {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
};

const getMatchCompletedMessage = (message?: string) => {
  const result = (message || "").trim().replace(/\.$/, "");
  const emoji = result.toLowerCase().includes("tied") ? "🤝" : "🏆";
  return `Match Completed🎉\n\n${result} ${emoji}`;
};

const formatDismissal = (ball: Ball) => {
  const bowler = ball.bowler || "Bowler";
  const helper = ball.wicketHelper?.trim() || "Fielder";

  switch (ball.wicketType) {
    case "bowled":
      return `b ${bowler}`;
    case "caught":
      return `c ${helper} b ${bowler}`;
    case "stumped":
      return `st ${helper} b ${bowler}`;
    case "lbw":
      return `lbw b ${bowler}`;
    case "hitWicket":
      return `hit wicket b ${bowler}`;
    case "runOut":
      return `run out (${helper})`;
    default:
      return "out";
  }
};

const parseInningsSnapshot = (value: unknown): InningsSnapshot | null => {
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
            parseInningsSnapshot(item.firstInnings) &&
            parseInningsSnapshot(item.secondInnings),
          ),
        )
      : [];
  } catch {
    return [];
  }
};

export default function ScorecardScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams();
  const routeMatchId = String(params.matchId || "");

  useEffect(() => {
    const backAction = () => {
      router.back();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );

    return () => backHandler.remove();
  }, []);

  const routeMatchName = String(params.matchName || "Match");
  const routeBattingTeam = String(params.battingTeam || "Batting Team");
  const routeBowlingTeam = String(params.bowlingTeam || "Bowling Team");
  const routeTotalRuns = Number(params.totalRuns || 0);
  const routeTotalWicketsDown = Number(params.totalWicketsDown || 0);
  const routeOversDisplay = String(params.oversDisplay || "0.0");
  const routeCrr = String(params.crr || "0.00");
  const routeStriker = String(params.striker || "");
  const routeNonStriker = String(params.nonStriker || "");
  const inningsNumber = Number(params.innings || 1);
  const target = params.target ? Number(params.target) : null;
  const canStartSecondInnings =
    String(params.canStartSecondInnings || "") === "true";
  const isMatchOver = String(params.isMatchOver || "") === "true";
  const matchResultMessage = String(params.matchResultMessage || "");

  const routeBalls = useMemo<Ball[]>(() => {
    try {
      const value = params.balls;
      if (!value) return [];
      const parsed = JSON.parse(String(value));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [params.balls]);

  const retiredPlayers = useMemo<RetiredPlayer[]>(() => {
    try {
      const value = params.retiredPlayers;
      if (!value) return [];
      const parsed = JSON.parse(String(value));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [params.retiredPlayers]);

  const isSuperOverRoute = String(params.isSuperOver || "") === "true";
  const superOverRoundNumber = Math.max(1, Number(params.superOverRound || 1));

  const routeFirstInningsData = useMemo(
    () => parseInningsSnapshot(params.firstInningsData),
    [params.firstInningsData],
  );

  const originalFirstInningsData = useMemo(
    () =>
      parseInningsSnapshot(params.originalFirstInningsData) ||
      routeFirstInningsData,
    [params.originalFirstInningsData, routeFirstInningsData],
  );

  const originalSecondInningsData = useMemo(
    () =>
      parseInningsSnapshot(params.originalSecondInningsData) ||
      parseInningsSnapshot(params.secondInningsData),
    [params.originalSecondInningsData, params.secondInningsData],
  );

  const superOverFirstInningsData = useMemo(
    () => parseInningsSnapshot(params.superOverFirstInningsData),
    [params.superOverFirstInningsData],
  );

  const routeCurrentInningsData = useMemo<InningsSnapshot>(() => {
    return {
      innings: inningsNumber,
      matchName: routeMatchName,
      battingTeam: routeBattingTeam,
      bowlingTeam: routeBowlingTeam,
      totalRuns: routeTotalRuns,
      totalWicketsDown: routeTotalWicketsDown,
      oversDisplay: routeOversDisplay,
      crr: routeCrr,
      extras: Number(params.extras || 0),
      totalOvers: Number(params.totalOvers || 20),
      totalWickets: Number(params.totalWickets || 10),
      striker: routeStriker,
      nonStriker: routeNonStriker,
      currentBowler: String(params.currentBowler || ""),
      balls: routeBalls,
      target: target || undefined,
    };
  }, [
    inningsNumber,
    params.currentBowler,
    params.extras,
    params.totalOvers,
    params.totalWickets,
    routeBalls,
    routeBattingTeam,
    routeBowlingTeam,
    routeCrr,
    routeMatchName,
    routeNonStriker,
    routeOversDisplay,
    routeStriker,
    routeTotalRuns,
    routeTotalWicketsDown,
    target,
  ]);

  const currentInningsData =
    isMatchOver && originalSecondInningsData
      ? originalSecondInningsData
      : routeCurrentInningsData;

  const firstInningsData = originalFirstInningsData;

  const superOverRounds = useMemo(() => {
    const explicitRounds = parseSuperOverRounds(params.superOverRounds);

    if (explicitRounds.length > 0) return explicitRounds;

    return parseSuperOverRounds(
      originalSecondInningsData?.superOverRounds ||
        routeCurrentInningsData.superOverRounds,
    );
  }, [
    originalSecondInningsData?.superOverRounds,
    params.superOverRounds,
    routeCurrentInningsData.superOverRounds,
  ]);

  const hasTwoInningsView = Boolean(
    firstInningsData &&
    inningsNumber === 2 &&
    (!isSuperOverRoute || isMatchOver),
  );
  const [selectedInnings, setSelectedInnings] = useState<"first" | "second">(
    hasTwoInningsView ? "second" : "first",
  );
  const [activeSection, setActiveSection] =
    useState<ScorecardSection>("scorecard");

  const scorecardCaptureRef = useRef<View | null>(null);
  const exportImageLayoutRef = useRef<ImageExportLayout>({
    width: 0,
    height: 0,
  });
  const [isExportCaptureVisible, setIsExportCaptureVisible] = useState(false);
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [noticeIcon, setNoticeIcon] = useState("✅");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [noticeCanOpenSettings, setNoticeCanOpenSettings] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const showNotice = (
    icon: string,
    title: string,
    message: string,
    canOpenSettings = false,
  ) => {
    setNoticeIcon(icon);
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
    } catch (error) {
      console.log("Open settings error", error);
      showNotice(
        "⚠️",
        "Settings Unavailable",
        "Could not open app settings. Please open Android Settings and allow photo access for CricScore.",
      );
    }
  };

  const waitForExportView = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        setTimeout(resolve, 350);
      });
    });

  const waitForExportLayout = async () => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      if (isValidImageExportLayout(exportImageLayoutRef.current)) {
        return exportImageLayoutRef.current;
      }

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      });
    }

    return exportImageLayoutRef.current;
  };

  const captureScorecardImage = async () => {
    exportImageLayoutRef.current = { width: 0, height: 0 };
    setIsExportCaptureVisible(true);
    await waitForExportView();

    try {
      if (!scorecardCaptureRef.current) {
        throw new Error("Scorecard view is not ready.");
      }

      const exportLayout = await waitForExportLayout();
      const captureSize = isValidImageExportLayout(exportLayout)
        ? getHighQualityCaptureSize(exportLayout, 1440, 18000, 22_000_000)
        : null;

      return await captureRef(scorecardCaptureRef.current, {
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
    } finally {
      setIsExportCaptureVisible(false);
    }
  };

  const shareScorecardImage = async () => {
    if (isSharing || isSaving) return;

    let uri: string | null = null;
    setIsSharing(true);

    try {
      uri = await captureScorecardImage();
      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        showNotice(
          "⚠️",
          "Sharing Unavailable",
          "Sharing is not available on this device.",
        );
        return;
      }

      await Sharing.shareAsync(uri, {
        dialogTitle: `${matchName} Scorecard`,
        mimeType: "image/png",
      });
    } catch (error) {
      console.log("Share image error", error);
      showNotice(
        "⚠️",
        "Share Failed",
        "Could not create or share the scorecard image.",
      );
    } finally {
      if (uri) {
        await FileSystem.deleteAsync(uri, { idempotent: true }).catch(
          () => undefined,
        );
      }
      setIsSharing(false);
    }
  };

  const saveScorecardImage = async () => {
    if (isSaving || isSharing) return;

    let uri: string | null = null;
    setIsSaving(true);

    try {
      const permission = await MediaLibrary.requestPermissionsAsync(true, [
        "photo",
      ]);

      if (!permission.granted) {
        if (permission.canAskAgain === false) {
          showNotice(
            "⚠️",
            "Permission Blocked",
            "Photo access is blocked for CricScore. Open app settings, allow photo access, and then try saving the scorecard again.",
            true,
          );
        } else {
          showNotice(
            "⚠️",
            "Permission Required",
            "Please allow photo access to save the scorecard image.",
          );
        }

        return;
      }

      uri = await captureScorecardImage();
      await MediaLibrary.saveToLibraryAsync(uri);

      showNotice(
        "✅",
        "Image Saved",
        "Scorecard image has been saved to your gallery.",
      );
    } catch (error) {
      console.log("Save image error", error);
      showNotice(
        "⚠️",
        "Save Failed",
        "Could not create or save the scorecard image.",
      );
    } finally {
      if (uri) {
        await FileSystem.deleteAsync(uri, { idempotent: true }).catch(
          () => undefined,
        );
      }
      setIsSaving(false);
    }
  };

  const displayData =
    isSuperOverRoute && !isMatchOver
      ? routeCurrentInningsData
      : selectedInnings === "first" && firstInningsData
        ? firstInningsData
        : currentInningsData;

  const matchName = displayData.matchName;
  const battingTeam = displayData.battingTeam;
  const bowlingTeam = displayData.bowlingTeam;
  const totalRuns = displayData.totalRuns;
  const totalWicketsDown = displayData.totalWicketsDown;
  const oversDisplay = displayData.oversDisplay;
  const crr = displayData.crr;
  const striker = displayData.striker;
  const nonStriker = displayData.nonStriker;
  const currentBowler = displayData.currentBowler;
  const balls = displayData.balls;

  const extrasBreakdown = useMemo(() => {
    return balls.reduce(
      (total, ball) => {
        if (
          ball.deliveryType === "wide" ||
          ball.deliveryType === "wideWicket"
        ) {
          total.wides += ball.extraRuns;
        }
        if (
          ball.deliveryType === "noBall" ||
          ball.deliveryType === "noBallWicket"
        ) {
          total.noBalls += ball.extraRuns;
        }
        if (ball.deliveryType === "bye") total.byes += ball.extraRuns;
        if (ball.deliveryType === "legBye") total.legByes += ball.extraRuns;
        return total;
      },
      { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    );
  }, [balls]);

  const totalExtras =
    extrasBreakdown.wides +
    extrasBreakdown.noBalls +
    extrasBreakdown.byes +
    extrasBreakdown.legByes;

  const battingScorecard = useMemo<BatterScore[]>(() => {
    const stats: Record<string, BatterScore> = {};

    const ensureBatter = (name?: string) => {
      if (!name) return;
      if (!stats[name]) {
        stats[name] = {
          name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          dismissal: "not out",
          isNotOut: true,
        };
      }
    };

    balls.forEach((ball) => {
      ensureBatter(ball.striker);
      ensureBatter(ball.nonStriker);
      ensureBatter(ball.dismissedPlayer);

      if (ball.striker) {
        stats[ball.striker].runs += ball.batterRuns;

        const countsAsBatterFacedBall =
          ball.isLegal ||
          ((ball.deliveryType === "noBall" ||
            ball.deliveryType === "noBallWicket") &&
            ball.batterRuns > 0);

        if (countsAsBatterFacedBall) {
          stats[ball.striker].balls += 1;
        }

        if (ball.batterRuns === 4) stats[ball.striker].fours += 1;
        if (ball.batterRuns === 6) stats[ball.striker].sixes += 1;
      }

      if (ball.isWicket && ball.dismissedPlayer) {
        ensureBatter(ball.dismissedPlayer);
        stats[ball.dismissedPlayer].dismissal = formatDismissal(ball);
        stats[ball.dismissedPlayer].isNotOut = false;
      }
    });

    ensureBatter(striker);
    ensureBatter(nonStriker);

    return Object.values(stats).map((batter) => {
      const retired = retiredPlayers.find(
        (item) =>
          item.name.trim().toLowerCase() === batter.name.trim().toLowerCase(),
      );

      if (retired && batter.isNotOut) {
        return {
          ...batter,
          dismissal:
            retired.reason === "Retired Hurt"
              ? "retired hurt"
              : `retired ${retired.reason.toLowerCase()}`,
        };
      }

      return batter;
    });
  }, [balls, striker, nonStriker, retiredPlayers]);

  const bowlingScorecard = useMemo<BowlerScore[]>(() => {
    const stats: Record<string, BowlerScore> = {};

    const ensureBowler = (name?: string) => {
      if (!name) return;
      if (!stats[name]) {
        stats[name] = {
          name,
          legalBalls: 0,
          runs: 0,
          wickets: 0,
          maidens: 0,
          economy: "0.00",
          overs: "0.0",
        };
      }
    };

    const maidenTracker: Record<
      string,
      { overLegalBalls: number; overBowlerRuns: number }
    > = {};

    balls.forEach((ball) => {
      ensureBowler(ball.bowler);
      if (!ball.bowler) return;

      if (!maidenTracker[ball.bowler]) {
        maidenTracker[ball.bowler] = { overLegalBalls: 0, overBowlerRuns: 0 };
      }

      const bowlerRunsThisBall =
        ball.deliveryType !== "bye" && ball.deliveryType !== "legBye"
          ? ball.teamRuns
          : 0;

      stats[ball.bowler].runs += bowlerRunsThisBall;
      maidenTracker[ball.bowler].overBowlerRuns += bowlerRunsThisBall;

      if (ball.isLegal) {
        stats[ball.bowler].legalBalls += 1;
        maidenTracker[ball.bowler].overLegalBalls += 1;
      }

      if (ball.isWicket && ball.wicketType !== "runOut") {
        stats[ball.bowler].wickets += 1;
      }

      if (maidenTracker[ball.bowler].overLegalBalls === 6) {
        if (maidenTracker[ball.bowler].overBowlerRuns === 0) {
          stats[ball.bowler].maidens += 1;
        }

        maidenTracker[ball.bowler] = { overLegalBalls: 0, overBowlerRuns: 0 };
      }
    });

    return Object.values(stats).map((bowler) => ({
      ...bowler,
      overs: oversFromBalls(bowler.legalBalls),
      economy:
        bowler.legalBalls === 0
          ? "0.00"
          : ((bowler.runs / bowler.legalBalls) * 6).toFixed(2),
    }));
  }, [balls]);

  const fallOfWickets = useMemo(() => {
    let runningRuns = 0;
    let runningWickets = 0;
    let legalBalls = 0;

    const batterAtFall: Record<string, { runs: number; balls: number }> = {};

    const ensureBatter = (name?: string) => {
      if (!name) return;
      if (!batterAtFall[name]) {
        batterAtFall[name] = { runs: 0, balls: 0 };
      }
    };

    return balls
      .map((ball) => {
        ensureBatter(ball.striker);
        ensureBatter(ball.nonStriker);
        ensureBatter(ball.dismissedPlayer);

        runningRuns += ball.teamRuns;

        if (ball.striker) {
          batterAtFall[ball.striker].runs += ball.batterRuns;

          const countsAsBatterFacedBall =
            ball.isLegal ||
            ((ball.deliveryType === "noBall" ||
              ball.deliveryType === "noBallWicket") &&
              ball.batterRuns > 0);

          if (countsAsBatterFacedBall) {
            batterAtFall[ball.striker].balls += 1;
          }
        }

        if (ball.isLegal) legalBalls += 1;

        if (!ball.isWicket || !ball.dismissedPlayer) return null;

        runningWickets += 1;

        const dismissedStats = batterAtFall[ball.dismissedPlayer] || {
          runs: 0,
          balls: 0,
        };

        return {
          score: `${runningRuns}/${runningWickets}`,
          batter: ball.dismissedPlayer,
          batterScore: `${dismissedStats.runs} (${dismissedStats.balls})`,
          over: oversFromBalls(legalBalls),
        };
      })
      .filter(Boolean) as {
      score: string;
      batter: string;
      batterScore: string;
      over: string;
    }[];
  }, [balls]);

  const partnerships = useMemo<PartnershipScore[]>(() => {
    if (balls.length === 0) return [];

    const normalizeName = (name?: string) => name?.trim() || "";
    const makePairKey = (playerA?: string, playerB?: string) =>
      [normalizeName(playerA), normalizeName(playerB)].sort().join("|");

    const result: PartnershipScore[] = [];

    let currentPlayerOne = normalizeName(balls[0].striker) || "Batter 1";
    let currentPlayerTwo = normalizeName(balls[0].nonStriker) || "Batter 2";
    let currentKey = makePairKey(currentPlayerOne, currentPlayerTwo);
    let currentRuns = 0;
    let currentBalls = 0;
    let currentWickets = 0;
    let playerOneRuns = 0;
    let playerTwoRuns = 0;
    let playerOneBalls = 0;
    let playerTwoBalls = 0;

    const resetCurrent = (playerA?: string, playerB?: string) => {
      currentPlayerOne = normalizeName(playerA) || "Batter 1";
      currentPlayerTwo = normalizeName(playerB) || "Batter 2";
      currentKey = makePairKey(currentPlayerOne, currentPlayerTwo);
      currentRuns = 0;
      currentBalls = 0;
      currentWickets = 0;
      playerOneRuns = 0;
      playerTwoRuns = 0;
      playerOneBalls = 0;
      playerTwoBalls = 0;
    };

    const pushCurrent = (endedBy: string) => {
      if (currentRuns === 0 && currentBalls === 0 && currentWickets === 0) {
        return;
      }

      result.push({
        id: `${currentPlayerOne}-${currentPlayerTwo}-${result.length}`,
        playerOne: currentPlayerOne,
        playerTwo: currentPlayerTwo,
        playerOneRuns,
        playerTwoRuns,
        playerOneBalls,
        playerTwoBalls,
        runs: currentRuns,
        balls: currentBalls,
        wickets: currentWickets,
        endedBy,
      });
    };

    balls.forEach((ball) => {
      const ballPairKey = makePairKey(ball.striker, ball.nonStriker);

      if (currentKey && ballPairKey !== currentKey) {
        pushCurrent("Retired / changed");
        resetCurrent(ball.striker, ball.nonStriker);
      }

      currentRuns += ball.teamRuns;
      if (ball.isLegal) currentBalls += 1;

      const strikerName = normalizeName(ball.striker);
      const countsAsBatterFacedBall =
        ball.isLegal ||
        ((ball.deliveryType === "noBall" ||
          ball.deliveryType === "noBallWicket") &&
          ball.batterRuns > 0);

      if (strikerName === currentPlayerOne) {
        playerOneRuns += ball.batterRuns;
        if (countsAsBatterFacedBall) playerOneBalls += 1;
      } else if (strikerName === currentPlayerTwo) {
        playerTwoRuns += ball.batterRuns;
        if (countsAsBatterFacedBall) playerTwoBalls += 1;
      }

      if (ball.isWicket) {
        currentWickets += 1;
        pushCurrent(
          ball.dismissedPlayer ? `${ball.dismissedPlayer} out` : "Wicket",
        );
        resetCurrent(ball.nextStriker, ball.nextNonStriker);
      }
    });

    pushCurrent("Not out");

    return result;
  }, [balls]);

  const manhattanData = useMemo<OverScore[]>(() => {
    const overs: OverScore[] = [];
    let legalBalls = 0;

    balls.forEach((ball) => {
      const overIndex = Math.floor(legalBalls / 6);

      if (!overs[overIndex]) {
        overs[overIndex] = {
          over: overIndex + 1,
          runs: 0,
          wickets: 0,
        };
      }

      overs[overIndex].runs += ball.teamRuns;

      if (ball.isWicket) {
        overs[overIndex].wickets += 1;
      }

      if (ball.isLegal) {
        legalBalls += 1;
      }
    });

    return overs.filter(Boolean);
  }, [balls]);

  const wormData = useMemo<WormPoint[]>(() => {
    const points: WormPoint[] = [];
    let runningRuns = 0;
    let legalBalls = 0;
    let wicketsInCurrentOver = 0;

    balls.forEach((ball) => {
      runningRuns += ball.teamRuns;
      if (ball.isWicket) wicketsInCurrentOver += 1;

      if (ball.isLegal) {
        legalBalls += 1;

        if (legalBalls % 6 === 0) {
          const completedOver = legalBalls / 6;
          points.push({
            over: String(completedOver),
            overValue: completedOver,
            runs: runningRuns,
            wickets: wicketsInCurrentOver,
          });
          wicketsInCurrentOver = 0;
        }
      }
    });

    if (legalBalls % 6 !== 0 || points.length === 0) {
      const overValue = legalBalls / 6;
      points.push({
        over: oversFromBalls(legalBalls),
        overValue,
        runs: runningRuns,
        wickets: wicketsInCurrentOver,
      });
    }

    return points.filter((point) => point.runs > 0 || point.over !== "0.0");
  }, [balls]);

  const overByOverData = useMemo<OverBreakdown[]>(() => {
    const overs: OverBreakdown[] = [];
    let legalBallsCount = 0;

    balls.forEach((ball) => {
      const overIndex = Math.floor(legalBallsCount / 6);

      if (!overs[overIndex]) {
        overs[overIndex] = {
          over: overIndex + 1,
          bowler: ball.bowler || "Bowler",
          runs: 0,
          wickets: 0,
          balls: [],
          legalBalls: 0,
        };
      }

      overs[overIndex].runs += ball.teamRuns;
      overs[overIndex].balls.push(ball);

      if (ball.isWicket) {
        overs[overIndex].wickets += 1;
      }

      if (ball.isLegal) {
        overs[overIndex].legalBalls += 1;
        legalBallsCount += 1;
      }
    });

    return overs.filter(Boolean).reverse();
  }, [balls]);

  const startSecondInningsFromScorecard = () => {
    if (isSuperOverRoute && superOverFirstInningsData) {
      const secondInningsTarget =
        superOverFirstInningsData.target ||
        superOverFirstInningsData.totalRuns + 1;

      router.replace({
        pathname: "/scoring",
        params: {
          matchId: routeMatchId,
          matchName: routeMatchName,
          battingTeam: superOverFirstInningsData.bowlingTeam,
          bowlingTeam: superOverFirstInningsData.battingTeam,
          overs: "1",
          wickets: "2",
          innings: "2",
          target: String(secondInningsTarget),
          isSuperOver: "true",
          superOverRound: String(superOverRoundNumber),
          firstInningsData: originalFirstInningsData
            ? JSON.stringify(originalFirstInningsData)
            : "",
          originalFirstInningsData: originalFirstInningsData
            ? JSON.stringify(originalFirstInningsData)
            : "",
          originalSecondInningsData: originalSecondInningsData
            ? JSON.stringify(originalSecondInningsData)
            : "",
          superOverFirstInningsData: JSON.stringify(superOverFirstInningsData),
          superOverRounds: JSON.stringify(superOverRounds),
        },
      });
      return;
    }

    if (!firstInningsData) return;

    const secondInningsTarget =
      firstInningsData.target || firstInningsData.totalRuns + 1;

    router.replace({
      pathname: "/scoring",
      params: {
        matchId: routeMatchId,
        matchName: firstInningsData.matchName,
        battingTeam: firstInningsData.bowlingTeam,
        bowlingTeam: firstInningsData.battingTeam,
        overs: String(firstInningsData.totalOvers),
        wickets: String(firstInningsData.totalWickets),
        innings: "2",
        target: String(secondInningsTarget),
        firstInningsData: JSON.stringify({
          ...firstInningsData,
          target: secondInningsTarget,
        }),
      },
    });
  };

  const goToMatchSummary = () => {
    if (!firstInningsData || !currentInningsData || !isMatchOver) return;

    router.push({
      pathname: "/match-summary",
      params: {
        matchName: routeMatchName,
        matchResultMessage,
        firstInningsData: JSON.stringify(firstInningsData),
        secondInningsData: JSON.stringify({
          ...currentInningsData,
          superOverRounds,
        }),
        superOverRounds: JSON.stringify(superOverRounds),
      },
    });
  };

  const isSelectedInningsCompleted = () => {
    const selectedLegalBalls = displayData.balls.filter(
      (ball) => ball.isLegal,
    ).length;

    if (
      selectedInnings === "first" &&
      (canStartSecondInnings || Boolean(firstInningsData))
    ) {
      return true;
    }

    if (selectedInnings === "second" && isMatchOver) return true;

    return (
      selectedLegalBalls >= displayData.totalOvers * 6 ||
      displayData.totalWicketsDown >= displayData.totalWickets
    );
  };

  const openPdfPreview = () => {
    const pdfFirstInnings =
      selectedInnings === "first" ? displayData : firstInningsData;

    const pdfSecondInnings =
      selectedInnings === "second" && firstInningsData ? displayData : null;

    if (!pdfFirstInnings) {
      showNotice("⚠️", "PDF Unavailable", "Innings data is not ready yet.");
      return;
    }

    router.push({
      pathname: "/pdf-preview",
      params: {
        matchName: routeMatchName,
        matchResultMessage:
          pdfSecondInnings && isMatchOver ? matchResultMessage : "",
        firstInningsData: JSON.stringify(pdfFirstInnings),
        secondInningsData: pdfSecondInnings
          ? JSON.stringify({ ...pdfSecondInnings, superOverRounds })
          : "",
        superOverRounds: JSON.stringify(superOverRounds),
      },
    });
  };

  const chartWidth = Math.min(Math.max(width - 32, 280), 900);

  const exportImageWidth = Math.min(430, Math.max(320, width - 28));

  const renderExportHeroCard = () => (
    <View
      style={[
        styles.summaryCard,
        { backgroundColor: colors.screen, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.teamName, { color: colors.text }]}>
        {battingTeam}
      </Text>
      <Text style={[styles.bigScore, { color: colors.primaryLight }]}>
        {totalRuns}/{totalWicketsDown}
      </Text>

      <View style={styles.scoreMetaRow}>
        <View
          style={[
            styles.scoreMetaChip,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.scoreMetaLabel, { color: colors.muted }]}>
            Overs
          </Text>
          <Text style={[styles.scoreMetaValue, { color: colors.text }]}>
            {oversDisplay}
          </Text>
        </View>

        <View
          style={[
            styles.scoreMetaChip,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.scoreMetaLabel, { color: colors.muted }]}>
            CRR
          </Text>
          <Text style={[styles.scoreMetaValue, { color: colors.text }]}>
            {crr}
          </Text>
        </View>

        <View
          style={[
            styles.scoreMetaChip,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.scoreMetaLabel, { color: colors.muted }]}>
            Wkts
          </Text>
          <Text style={[styles.scoreMetaValue, { color: colors.text }]}>
            {totalWicketsDown}
          </Text>
        </View>

        <View
          style={[
            styles.scoreMetaChip,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.scoreMetaLabel, { color: colors.muted }]}>
            Extras
          </Text>
          <Text style={[styles.scoreMetaValue, { color: colors.text }]}>
            {totalExtras}
          </Text>
        </View>
      </View>

      <View style={styles.vsRow}>
        <View style={[styles.vsBadge, { backgroundColor: colors.primary }]}>
          <Text style={styles.vsBadgeText}>VS</Text>
        </View>
        <Text style={[styles.opponentName, { color: colors.muted }]}>
          {bowlingTeam}
        </Text>
      </View>
    </View>
  );

  const renderExportBattingTable = () => (
    <>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Batting</Text>
      <View
        style={[
          styles.tableCard,
          { backgroundColor: colors.screen, borderColor: colors.border },
        ]}
      >
        <View style={[styles.tableHeader, { backgroundColor: colors.card }]}>
          <Text
            style={[
              styles.nameCell,
              styles.headerText,
              { color: colors.muted },
            ]}
          >
            🏏 Batter
          </Text>
          <Text style={[styles.cell, { color: colors.text }]}>R</Text>
          <Text style={[styles.cell, { color: colors.text }]}>B</Text>
          <Text style={[styles.cell, { color: colors.text }]}>4s</Text>
          <Text style={[styles.cell, { color: colors.text }]}>6s</Text>
          <Text style={[styles.cell, { color: colors.text }]}>SR</Text>
        </View>

        {battingScorecard.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            No batting data yet
          </Text>
        ) : (
          battingScorecard.map((batter) => {
            const strikeRate =
              batter.balls === 0
                ? "0.0"
                : ((batter.runs / batter.balls) * 100).toFixed(1);

            return (
              <View
                key={`export-batter-${batter.name}`}
                style={[styles.tableRow, { borderTopColor: colors.border }]}
              >
                <View style={styles.nameCell}>
                  <Text style={[styles.playerName, { color: colors.text }]}>
                    {batter.name}
                  </Text>
                  <Text style={[styles.dismissalText, { color: colors.muted }]}>
                    {batter.dismissal}
                  </Text>
                </View>
                <Text style={[styles.cell, { color: colors.text }]}>
                  {batter.runs}
                </Text>
                <Text style={[styles.cell, { color: colors.text }]}>
                  {batter.balls}
                </Text>
                <Text style={[styles.cell, { color: colors.text }]}>
                  {batter.fours}
                </Text>
                <Text style={[styles.cell, { color: colors.text }]}>
                  {batter.sixes}
                </Text>
                <Text style={[styles.cell, { color: colors.text }]}>
                  {strikeRate}
                </Text>
              </View>
            );
          })
        )}
      </View>
    </>
  );

  const renderExportBowlingTable = () => (
    <>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Bowling</Text>
      <View
        style={[
          styles.tableCard,
          { backgroundColor: colors.screen, borderColor: colors.border },
        ]}
      >
        <View style={[styles.tableHeader, { backgroundColor: colors.card }]}>
          <Text
            style={[
              styles.nameCell,
              styles.headerText,
              { color: colors.muted },
            ]}
          >
            🤾🏻 Bowler
          </Text>
          <Text style={[styles.cell, { color: colors.text }]}>O</Text>
          <Text style={[styles.cell, { color: colors.text }]}>M</Text>
          <Text style={[styles.cell, { color: colors.text }]}>R</Text>
          <Text style={[styles.cell, { color: colors.text }]}>W</Text>
          <Text style={[styles.cell, { color: colors.text }]}>Eco</Text>
        </View>

        {bowlingScorecard.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            No bowling data yet
          </Text>
        ) : (
          bowlingScorecard.map((bowler) => (
            <View
              key={`export-bowler-${bowler.name}`}
              style={[styles.tableRow, { borderTopColor: colors.border }]}
            >
              <View style={styles.nameCell}>
                <Text
                  style={[styles.nameCellText, { color: colors.text }]}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                  allowFontScaling={false}
                >
                  {bowler.name}
                </Text>
              </View>
              <Text
                style={[styles.cell, { color: colors.text }]}
                numberOfLines={1}
                allowFontScaling={false}
              >
                {bowler.overs}
              </Text>
              <Text
                style={[styles.cell, { color: colors.text }]}
                numberOfLines={1}
                allowFontScaling={false}
              >
                {bowler.maidens}
              </Text>
              <Text
                style={[styles.cell, { color: colors.text }]}
                numberOfLines={1}
                allowFontScaling={false}
              >
                {bowler.runs}
              </Text>
              <Text
                style={[styles.cell, { color: colors.text }]}
                numberOfLines={1}
                allowFontScaling={false}
              >
                {bowler.wickets}
              </Text>
              <Text
                style={[styles.cell, { color: colors.text }]}
                numberOfLines={1}
                allowFontScaling={false}
              >
                {bowler.economy}
              </Text>
            </View>
          ))
        )}
      </View>
    </>
  );

  const renderExportOvers = () => (
    <>
      {renderExportHeroCard()}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        📋 Overs
      </Text>
      <View
        style={[
          styles.oversCard,
          { backgroundColor: colors.screen, borderColor: colors.border },
        ]}
      >
        {overByOverData.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            No over data yet
          </Text>
        ) : (
          overByOverData.map((over) => (
            <View
              key={`export-over-${over.over}`}
              style={[
                styles.overItem,
                {
                  backgroundColor: isDark ? "#111827" : "#F8FAFC",
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.overTopRow}>
                <View style={styles.overTopInfo}>
                  <Text style={[styles.overTitle, { color: colors.text }]}>
                    Over {over.over}
                  </Text>
                  <Text
                    style={[styles.overBowler, { color: colors.muted }]}
                    numberOfLines={2}
                    ellipsizeMode="tail"
                  >
                    Bowler: {over.bowler}
                  </Text>
                </View>

                <View style={styles.overScoreBox}>
                  <Text style={styles.overRuns}>{over.runs}</Text>
                  <Text style={[styles.overRunsLabel, { color: colors.muted }]}>
                    Runs
                  </Text>
                </View>
              </View>

              <View style={styles.exportBallsRow}>
                {over.balls.map((ball, index) => {
                  const isExtra =
                    ball.deliveryType === "wide" ||
                    ball.deliveryType === "noBall" ||
                    ball.deliveryType === "bye" ||
                    ball.deliveryType === "legBye";
                  const isFour =
                    ball.deliveryType === null && ball.label === "4";
                  const isSix =
                    ball.deliveryType === null && ball.label === "6";

                  return (
                    <View
                      key={`export-over-${over.over}-${ball.label}-${index}`}
                      style={[
                        styles.overBallChip,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                        },
                        isFour && styles.fourBallChip,
                        isSix && styles.sixBallChip,
                        isExtra && styles.extraBallChip,
                        ball.isWicket && styles.wicketBallChip,
                      ]}
                    >
                      <Text
                        style={[
                          styles.overBallText,
                          {
                            color:
                              ball.isWicket || isFour || isSix
                                ? "#FFFFFF"
                                : isExtra
                                  ? "#111827"
                                  : isDark
                                    ? "#FFFFFF"
                                    : "#111827",
                          },
                        ]}
                      >
                        {ball.label}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <View style={styles.overFooterRow}>
                <Text style={[styles.overFooterText, { color: colors.muted }]}>
                  Extras:{" "}
                  {over.balls.reduce((sum, ball) => sum + ball.extraRuns, 0)}
                </Text>
                <Text style={[styles.overFooterText, { color: colors.muted }]}>
                  Wickets: {over.wickets}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </>
  );

  const renderExportPartnerships = () => (
    <>
      {renderExportHeroCard()}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Partnerships
      </Text>
      <View
        style={[
          styles.partnershipCard,
          { backgroundColor: colors.screen, borderColor: colors.border },
        ]}
      >
        {partnerships.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            No partnership data yet
          </Text>
        ) : (
          partnerships.map((item, index) => {
            const batterTotalRuns = item.playerOneRuns + item.playerTwoRuns;
            const playerOneWidth = `${Math.round(
              batterTotalRuns === 0
                ? 50
                : Math.max(8, (item.playerOneRuns / batterTotalRuns) * 100),
            )}%` as `${number}%`;

            const playerTwoWidth = `${Math.round(
              batterTotalRuns === 0
                ? 50
                : Math.max(8, (item.playerTwoRuns / batterTotalRuns) * 100),
            )}%` as `${number}%`;

            return (
              <View
                key={`export-partnership-${item.id}`}
                style={[
                  styles.partnershipVisualCard,
                  {
                    backgroundColor: isDark ? "#111827" : "#F8FAFC",
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.partnershipHeaderRow}>
                  <Text
                    style={[styles.partnershipLabel, { color: colors.muted }]}
                  >
                    Partnership {index + 1}
                  </Text>
                  <Text
                    style={[styles.partnershipMeta, { color: colors.muted }]}
                  >
                    {item.endedBy}
                  </Text>
                </View>

                <View style={styles.partnershipScoreRow}>
                  <View style={styles.partnershipBatterSide}>
                    <Text
                      numberOfLines={2}
                      ellipsizeMode="tail"
                      style={[
                        styles.partnershipBatterName,
                        { color: colors.text },
                      ]}
                    >
                      {item.playerOne}
                    </Text>
                    <Text style={styles.partnershipBatterScore}>
                      {item.playerOneRuns}
                      <Text
                        style={[
                          styles.partnershipBatterBalls,
                          { color: colors.muted },
                        ]}
                      >
                        {" "}
                        ({item.playerOneBalls})
                      </Text>
                    </Text>
                    <View
                      style={[
                        styles.partnershipTrack,
                        { backgroundColor: isDark ? "#1E293B" : "#E2E8F0" },
                      ]}
                    >
                      <View
                        style={[
                          styles.partnershipLeftBar,
                          { width: playerOneWidth },
                        ]}
                      />
                    </View>
                  </View>

                  <View
                    style={[
                      styles.partnershipTotalCircle,
                      {
                        backgroundColor: isDark ? "#052E16" : "#DCFCE7",
                        borderColor: colors.primaryLight,
                      },
                    ]}
                  >
                    <Text style={styles.partnershipTotalRuns}>{item.runs}</Text>
                    <Text
                      style={[
                        styles.partnershipTotalBalls,
                        { color: isDark ? "#BBF7D0" : "#166534" },
                      ]}
                    >
                      {item.balls} balls
                    </Text>
                  </View>

                  <View style={styles.partnershipBatterSide}>
                    <Text
                      numberOfLines={2}
                      ellipsizeMode="tail"
                      style={[
                        styles.partnershipBatterName,
                        { color: colors.text, textAlign: "right" },
                      ]}
                    >
                      {item.playerTwo}
                    </Text>
                    <Text
                      style={[
                        styles.partnershipBatterScore,
                        { textAlign: "right" },
                      ]}
                    >
                      {item.playerTwoRuns}
                      <Text
                        style={[
                          styles.partnershipBatterBalls,
                          { color: colors.muted },
                        ]}
                      >
                        {" "}
                        ({item.playerTwoBalls})
                      </Text>
                    </Text>
                    <View
                      style={[
                        styles.partnershipTrack,
                        { backgroundColor: isDark ? "#1E293B" : "#E2E8F0" },
                      ]}
                    >
                      <View
                        style={[
                          styles.partnershipRightBar,
                          { width: playerTwoWidth },
                        ]}
                      />
                    </View>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>
    </>
  );

  const renderExportImageContent = () => {
    if (activeSection === "overs") return renderExportOvers();
    if (activeSection === "analytics") return renderExportPartnerships();

    return (
      <>
        {renderExportHeroCard()}
        {renderExportBattingTable()}
        {renderExportBowlingTable()}
      </>
    );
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

        <View style={styles.headerTitleWrap}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Scorecard
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.muted }]}>
            {matchName}
          </Text>
        </View>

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
          {
            width: "100%",
            maxWidth: 1100,
            alignSelf: "center",
            backgroundColor: colors.background,
          },
        ]}
      >
        <View
          ref={scorecardCaptureRef}
          collapsable={false}
          style={[styles.captureWrap, { backgroundColor: colors.background }]}
        >
          {isExportCaptureVisible ? (
            <View
              collapsable={false}
              style={[
                styles.imageCaptureCard,
                {
                  backgroundColor: colors.background,
                  width: exportImageWidth,
                },
              ]}
              onLayout={(event) => {
                exportImageLayoutRef.current = event.nativeEvent.layout;
              }}
            >
              {renderExportImageContent()}
            </View>
          ) : (
            <>
              {hasTwoInningsView ? (
                <View
                  style={[
                    styles.inningsTabs,
                    {
                      backgroundColor: colors.screen,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={[
                      styles.inningsTab,
                      selectedInnings === "first" && {
                        backgroundColor: colors.primary,
                        borderColor: colors.primaryLight,
                        borderWidth: 1,
                      },
                    ]}
                    onPress={() => setSelectedInnings("first")}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.inningsTabText,
                        {
                          color:
                            selectedInnings === "first"
                              ? "#FFFFFF"
                              : colors.muted,
                        },
                      ]}
                    >
                      1st Innings
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.inningsTab,
                      selectedInnings === "second" && {
                        backgroundColor: colors.primary,
                        borderColor: colors.primaryLight,
                        borderWidth: 1,
                      },
                    ]}
                    onPress={() => setSelectedInnings("second")}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.inningsTabText,
                        {
                          color:
                            selectedInnings === "second"
                              ? "#FFFFFF"
                              : colors.muted,
                        },
                      ]}
                    >
                      2nd Innings
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              <View
                style={[
                  styles.summaryCard,
                  {
                    backgroundColor: colors.screen,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.summaryHeaderRow}>
                  <View style={styles.summaryTeamBlock}>
                    <Text
                      style={[styles.teamName, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {battingTeam}
                    </Text>

                    <View style={styles.vsRow}>
                      <View
                        style={[
                          styles.vsBadge,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Text style={styles.vsBadgeText}>VS</Text>
                      </View>
                      <Text
                        style={[styles.opponentName, { color: colors.muted }]}
                        numberOfLines={1}
                      >
                        {bowlingTeam}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.summaryScoreBlock}>
                    <Text
                      style={[styles.bigScore, { color: colors.primaryLight }]}
                      numberOfLines={1}
                    >
                      {totalRuns}/{totalWicketsDown}
                    </Text>
                    <Text style={[styles.summaryLine, { color: colors.muted }]}>
                      {oversDisplay} Overs
                    </Text>
                  </View>
                </View>

                <View style={styles.scoreMetaRow}>
                  <View
                    style={[
                      styles.scoreMetaChip,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.scoreMetaLabel, { color: colors.muted }]}
                    >
                      📋 Overs
                    </Text>
                    <Text
                      style={[styles.scoreMetaValue, { color: colors.text }]}
                    >
                      {oversDisplay}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.scoreMetaChip,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.scoreMetaLabel,
                        { color: isDark ? "#CBD5E1" : "#334155" },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                    >
                      📈 CRR
                    </Text>
                    <Text
                      style={[styles.scoreMetaValue, { color: colors.text }]}
                    >
                      {crr}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.scoreMetaChip,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.scoreMetaLabel, { color: colors.muted }]}
                    >
                      🏏 Wkts
                    </Text>
                    <Text
                      style={[styles.scoreMetaValue, { color: colors.text }]}
                    >
                      {totalWicketsDown}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.scoreMetaChip,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.scoreMetaLabel, { color: colors.muted }]}
                    >
                      ➕ Extras
                    </Text>
                    <Text
                      style={[styles.scoreMetaValue, { color: colors.text }]}
                    >
                      {totalExtras}
                    </Text>
                  </View>
                </View>

                {selectedInnings === "second" && target ? (
                  isMatchOver && matchResultMessage ? (
                    <View
                      style={[
                        styles.scorecardResultBanner,
                        {
                          backgroundColor: isDark ? "#14532D" : "#DCFCE7",
                          borderColor: colors.primaryLight,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.scorecardResultText,
                          { color: isDark ? "#DCFCE7" : "#14532D" },
                        ]}
                      >
                        {getMatchCompletedMessage(matchResultMessage)}
                      </Text>

                      <TouchableOpacity
                        style={styles.scorecardSummaryButton}
                        onPress={goToMatchSummary}
                        accessibilityRole="button"
                      >
                        <Text style={styles.scorecardSummaryButtonText}>
                          View Match Summary
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <Text
                      style={[
                        styles.targetInfoText,
                        { color: isDark ? "#FACC15" : "#92400E" },
                      ]}
                    >
                      Target {target} • Need {Math.max(target - totalRuns, 0)}
                    </Text>
                  )
                ) : null}
              </View>

              <View
                style={[
                  styles.sectionTabs,
                  {
                    backgroundColor: colors.screen,
                    borderColor: colors.border,
                  },
                ]}
              >
                {(
                  [
                    { key: "scorecard", icon: "📋", label: "Score" },
                    { key: "overs", icon: "⏱️", label: "Overs" },
                    { key: "analytics", icon: "📊", label: "Stats" },
                  ] as { key: ScorecardSection; icon: string; label: string }[]
                ).map((item) => {
                  const active = activeSection === item.key;

                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[
                        styles.sectionTab,
                        active && {
                          backgroundColor: colors.primary,
                          borderColor: colors.primaryLight,
                          borderWidth: 1,
                        },
                      ]}
                      onPress={() => setActiveSection(item.key)}
                      accessibilityRole="button"
                    >
                      <View style={styles.sectionTabInner}>
                        <Text style={styles.sectionTabIcon}>{item.icon}</Text>
                        <Text
                          style={[
                            styles.sectionTabText,
                            { color: active ? "#FFFFFF" : colors.muted },
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}
                        >
                          {item.label}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {activeSection === "scorecard" ? (
                <>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    🏏 Batting
                  </Text>
                  <View
                    style={[
                      styles.tableCard,
                      {
                        backgroundColor: colors.screen,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.tableHeader,
                        { backgroundColor: colors.card },
                      ]}
                    >
                      <Text
                        style={[
                          styles.nameCell,
                          styles.headerText,
                          { color: colors.muted },
                        ]}
                      >
                        🏏 Batter
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        R
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        B
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        4s
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        6s
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        SR
                      </Text>
                    </View>

                    {battingScorecard.length === 0 ? (
                      <Text style={[styles.emptyText, { color: colors.muted }]}>
                        No batting data yet
                      </Text>
                    ) : (
                      battingScorecard.map((batter) => {
                        const strikeRate =
                          batter.balls === 0
                            ? "0.0"
                            : ((batter.runs / batter.balls) * 100).toFixed(1);
                        const inningsCompleted = isSelectedInningsCompleted();
                        const isCurrentStriker =
                          !inningsCompleted && batter.name === striker;
                        const isCurrentNonStriker =
                          !inningsCompleted && batter.name === nonStriker;
                        const isCurrentBatter =
                          isCurrentStriker || isCurrentNonStriker;
                        const showNotOutStar =
                          inningsCompleted && batter.isNotOut;

                        return (
                          <View
                            key={batter.name}
                            style={[
                              styles.tableRow,
                              { borderTopColor: colors.border },
                              isCurrentBatter && [
                                styles.currentPlayerRow,
                                {
                                  backgroundColor: isDark
                                    ? "rgba(34, 197, 94, 0.14)"
                                    : "rgba(34, 197, 94, 0.10)",
                                },
                              ],
                            ]}
                          >
                            <View style={styles.nameCell}>
                              <View style={styles.playerNameBadgeRow}>
                                <Text
                                  style={[
                                    styles.playerName,
                                    { color: colors.text },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {batter.name}
                                  {showNotOutStar ? " *" : ""}
                                </Text>
                                {isCurrentStriker ? (
                                  <Text style={styles.strikerBadge}>⚡</Text>
                                ) : null}
                                {isCurrentNonStriker ? (
                                  <Text style={styles.nonStrikerBadge}>🛡️</Text>
                                ) : null}
                              </View>
                              <Text
                                style={[
                                  styles.dismissalText,
                                  { color: colors.muted },
                                ]}
                                numberOfLines={1}
                              >
                                {batter.dismissal}
                              </Text>
                            </View>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {batter.runs}
                            </Text>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {batter.balls}
                            </Text>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {batter.fours}
                            </Text>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {batter.sixes}
                            </Text>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {strikeRate}
                            </Text>
                          </View>
                        );
                      })
                    )}
                  </View>

                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    ➕ Extras
                  </Text>
                  <View
                    style={[
                      styles.extrasInlineCard,
                      {
                        backgroundColor: colors.screen,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.extrasInlineTotal, { color: colors.text }]}
                    >
                      Total Extras: {totalExtras}
                    </Text>
                    <Text
                      style={[
                        styles.extrasInlineBreakdown,
                        { color: colors.muted },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      W ({extrasBreakdown.wides}) • Nb (
                      {extrasBreakdown.noBalls}) • B ({extrasBreakdown.byes}) •
                      Lb ({extrasBreakdown.legByes})
                    </Text>
                  </View>

                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    🕘 Timeline
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.timelineWrap}
                  >
                    {balls.length === 0 ? (
                      <Text style={[styles.emptyText, { color: colors.muted }]}>
                        No balls yet
                      </Text>
                    ) : (
                      balls.map((ball, index) => {
                        const isExtra =
                          ball.deliveryType === "wide" ||
                          ball.deliveryType === "noBall" ||
                          ball.deliveryType === "bye" ||
                          ball.deliveryType === "legBye";
                        const isFour =
                          ball.deliveryType === null && ball.label === "4";
                        const isSix =
                          ball.deliveryType === null && ball.label === "6";

                        return (
                          <View
                            key={`${ball.label}-${index}`}
                            style={[
                              styles.ballChip,
                              {
                                backgroundColor: colors.card,
                                borderColor: colors.border,
                              },
                              isFour && styles.fourBallChip,
                              isSix && styles.sixBallChip,
                              isExtra && styles.extraBallChip,
                              ball.isWicket && styles.wicketBallChip,
                            ]}
                          >
                            <Text
                              style={[
                                styles.ballChipText,
                                {
                                  color:
                                    ball.isWicket || isFour || isSix
                                      ? "#FFFFFF"
                                      : isExtra
                                        ? "#111827"
                                        : isDark
                                          ? "#FFFFFF"
                                          : "#111827",
                                },
                              ]}
                            >
                              {ball.label}
                            </Text>
                          </View>
                        );
                      })
                    )}
                  </ScrollView>

                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    🥎 Bowling
                  </Text>
                  <View
                    style={[
                      styles.tableCard,
                      {
                        backgroundColor: colors.screen,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.tableHeader,
                        { backgroundColor: colors.card },
                      ]}
                    >
                      <Text
                        style={[
                          styles.nameCell,
                          styles.headerText,
                          { color: colors.muted },
                        ]}
                      >
                        🤾🏻 Bowler
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        O
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        M
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        R
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        W
                      </Text>
                      <Text style={[styles.cell, { color: colors.text }]}>
                        Eco
                      </Text>
                    </View>

                    {bowlingScorecard.length === 0 ? (
                      <Text style={[styles.emptyText, { color: colors.muted }]}>
                        No bowling data yet
                      </Text>
                    ) : (
                      bowlingScorecard.map((bowler) => {
                        const inningsCompleted = isSelectedInningsCompleted();
                        const isCurrentBowler =
                          !inningsCompleted && bowler.name === currentBowler;
                        const showCurrentBowlerStar =
                          inningsCompleted && bowler.name === currentBowler;

                        return (
                          <View
                            key={bowler.name}
                            style={[
                              styles.tableRow,
                              { borderTopColor: colors.border },
                              isCurrentBowler && [
                                styles.currentPlayerRow,
                                {
                                  backgroundColor: isDark
                                    ? "rgba(34, 197, 94, 0.14)"
                                    : "rgba(34, 197, 94, 0.10)",
                                },
                              ],
                            ]}
                          >
                            <View style={styles.nameCell}>
                              <View style={styles.playerNameBadgeRow}>
                                <Text
                                  style={[
                                    styles.nameCellText,
                                    { color: colors.text },
                                  ]}
                                  numberOfLines={2}
                                  ellipsizeMode="tail"
                                >
                                  {bowler.name}
                                  {showCurrentBowlerStar ? " *" : ""}
                                </Text>
                                {isCurrentBowler ? (
                                  <Text style={styles.currentBowlerBadge}>
                                    🟢
                                  </Text>
                                ) : null}
                              </View>
                            </View>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {bowler.overs}
                            </Text>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {bowler.maidens}
                            </Text>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {bowler.runs}
                            </Text>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {bowler.wickets}
                            </Text>
                            <Text style={[styles.cell, { color: colors.text }]}>
                              {bowler.economy}
                            </Text>
                          </View>
                        );
                      })
                    )}
                  </View>

                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    🎯 Fall of Wickets
                  </Text>
                  <View
                    style={[
                      styles.fowCard,
                      {
                        backgroundColor: colors.screen,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {fallOfWickets.length === 0 ? (
                      <Text style={[styles.emptyText, { color: colors.muted }]}>
                        No wickets yet
                      </Text>
                    ) : (
                      fallOfWickets.map((item, index) => (
                        <View
                          key={`${item.score}-${index}`}
                          style={[
                            styles.fowItem,
                            {
                              backgroundColor: isDark ? "#111827" : "#F8FAFC",
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.fowScoreBadge,
                              { backgroundColor: colors.primary },
                            ]}
                          >
                            <Text style={styles.fowScoreText}>
                              {item.score}
                            </Text>
                          </View>

                          <View style={styles.fowBatterWrap}>
                            <Text
                              style={[
                                styles.fowBatterName,
                                { color: colors.text },
                              ]}
                            >
                              {item.batter}
                            </Text>
                            <Text
                              style={[
                                styles.fowDetail,
                                { color: colors.muted },
                              ]}
                            >
                              {item.batterScore} at {item.over} overs
                            </Text>
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                </>
              ) : null}

              {activeSection === "overs" ? (
                <>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    ⏱️ Overs
                  </Text>
                  <View
                    style={[
                      styles.oversCard,
                      {
                        backgroundColor: colors.screen,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {overByOverData.length === 0 ? (
                      <Text style={[styles.emptyText, { color: colors.muted }]}>
                        No over data yet
                      </Text>
                    ) : (
                      overByOverData.map((over) => (
                        <View
                          key={`over-breakdown-${over.over}`}
                          style={[
                            styles.overItem,
                            {
                              backgroundColor: isDark ? "#111827" : "#F8FAFC",
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <View style={styles.overTopRow}>
                            <View style={styles.overTopInfo}>
                              <Text
                                style={[
                                  styles.overTitle,
                                  { color: colors.text },
                                ]}
                              >
                                ⏱️ Over {over.over}
                              </Text>
                              <Text
                                style={[
                                  styles.overBowler,
                                  { color: colors.muted },
                                ]}
                              >
                                🤾🏻 Bowler: {over.bowler}
                              </Text>
                            </View>

                            <View style={styles.overScoreBox}>
                              <Text style={styles.overRuns}>{over.runs}</Text>
                              <Text
                                style={[
                                  styles.overRunsLabel,
                                  { color: colors.muted },
                                ]}
                              >
                                Runs
                              </Text>
                            </View>
                          </View>

                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.overBallsRow}
                          >
                            {over.balls.map((ball, index) => {
                              const isExtra =
                                ball.deliveryType === "wide" ||
                                ball.deliveryType === "noBall" ||
                                ball.deliveryType === "bye" ||
                                ball.deliveryType === "legBye";
                              const isFour =
                                ball.deliveryType === null &&
                                ball.label === "4";
                              const isSix =
                                ball.deliveryType === null &&
                                ball.label === "6";

                              return (
                                <View
                                  key={`${over.over}-${ball.label}-${index}`}
                                  style={[
                                    styles.overBallChip,
                                    {
                                      backgroundColor: colors.card,
                                      borderColor: colors.border,
                                    },
                                    isFour && styles.fourBallChip,
                                    isSix && styles.sixBallChip,
                                    isExtra && styles.extraBallChip,
                                    ball.isWicket && styles.wicketBallChip,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.overBallText,
                                      {
                                        color:
                                          ball.isWicket || isFour || isSix
                                            ? "#FFFFFF"
                                            : isExtra
                                              ? "#111827"
                                              : isDark
                                                ? "#FFFFFF"
                                                : "#111827",
                                      },
                                    ]}
                                  >
                                    {ball.label}
                                  </Text>
                                </View>
                              );
                            })}
                          </ScrollView>

                          <View style={styles.overFooterRow}>
                            <Text
                              style={[
                                styles.overFooterText,
                                { color: colors.muted },
                              ]}
                            >
                              ➕ Extras:{" "}
                              {over.balls.reduce(
                                (sum, ball) => sum + ball.extraRuns,
                                0,
                              )}
                            </Text>
                            <Text
                              style={[
                                styles.overFooterText,
                                { color: colors.muted },
                              ]}
                            >
                              🎯 Wickets: {over.wickets}
                            </Text>
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                </>
              ) : null}

              {activeSection === "analytics" ? (
                <>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    🤝 Partnerships
                  </Text>
                  <View
                    style={[
                      styles.partnershipCard,
                      {
                        backgroundColor: colors.screen,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {partnerships.length === 0 ? (
                      <Text style={[styles.emptyText, { color: colors.muted }]}>
                        No partnership data yet
                      </Text>
                    ) : (
                      partnerships.map((item, index) => {
                        const batterTotalRuns =
                          item.playerOneRuns + item.playerTwoRuns;
                        const playerOneWidth = `${
                          batterTotalRuns === 0
                            ? 50
                            : Math.max(
                                8,
                                (item.playerOneRuns / batterTotalRuns) * 100,
                              )
                        }%` as const;

                        const playerTwoWidth = `${
                          batterTotalRuns === 0
                            ? 50
                            : Math.max(
                                8,
                                (item.playerTwoRuns / batterTotalRuns) * 100,
                              )
                        }%` as const;

                        return (
                          <View
                            key={item.id}
                            style={[
                              styles.partnershipVisualCard,
                              {
                                backgroundColor: isDark ? "#111827" : "#F8FAFC",
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <View style={styles.partnershipHeaderRow}>
                              <Text
                                style={[
                                  styles.partnershipLabel,
                                  { color: colors.muted },
                                ]}
                              >
                                🤝 Partnership {index + 1}
                              </Text>
                              <Text
                                style={[
                                  styles.partnershipMeta,
                                  { color: colors.muted },
                                ]}
                              >
                                {item.endedBy}
                              </Text>
                            </View>

                            <View style={styles.partnershipScoreRow}>
                              <View style={styles.partnershipBatterSide}>
                                <Text
                                  numberOfLines={1}
                                  style={[
                                    styles.partnershipBatterName,
                                    { color: colors.text },
                                  ]}
                                >
                                  {item.playerOne}
                                </Text>
                                <Text style={styles.partnershipBatterScore}>
                                  {item.playerOneRuns}
                                  <Text
                                    style={[
                                      styles.partnershipBatterBalls,
                                      { color: colors.muted },
                                    ]}
                                  >
                                    {" "}
                                    ({item.playerOneBalls})
                                  </Text>
                                </Text>
                                <View
                                  style={[
                                    styles.partnershipTrack,
                                    {
                                      backgroundColor: isDark
                                        ? "#1E293B"
                                        : "#E2E8F0",
                                    },
                                  ]}
                                >
                                  <View
                                    style={[
                                      styles.partnershipLeftBar,
                                      { width: playerOneWidth },
                                    ]}
                                  />
                                </View>
                              </View>

                              <View
                                style={[
                                  styles.partnershipTotalCircle,
                                  {
                                    backgroundColor: isDark
                                      ? "#052E16"
                                      : "#DCFCE7",
                                    borderColor: colors.primaryLight,
                                  },
                                ]}
                              >
                                <Text style={styles.partnershipTotalRuns}>
                                  {item.runs}
                                </Text>
                                <Text
                                  style={[
                                    styles.partnershipTotalBalls,
                                    { color: isDark ? "#BBF7D0" : "#166534" },
                                  ]}
                                >
                                  {item.balls} balls
                                </Text>
                              </View>

                              <View style={styles.partnershipBatterSide}>
                                <Text
                                  numberOfLines={1}
                                  style={[
                                    styles.partnershipBatterName,
                                    { color: colors.text, textAlign: "right" },
                                  ]}
                                >
                                  {item.playerTwo}
                                </Text>
                                <Text
                                  style={[
                                    styles.partnershipBatterScore,
                                    { textAlign: "right" },
                                  ]}
                                >
                                  {item.playerTwoRuns}
                                  <Text
                                    style={[
                                      styles.partnershipBatterBalls,
                                      { color: colors.muted },
                                    ]}
                                  >
                                    {" "}
                                    ({item.playerTwoBalls})
                                  </Text>
                                </Text>
                                <View
                                  style={[
                                    styles.partnershipTrack,
                                    {
                                      backgroundColor: isDark
                                        ? "#1E293B"
                                        : "#E2E8F0",
                                    },
                                  ]}
                                >
                                  <View
                                    style={[
                                      styles.partnershipRightBar,
                                      { width: playerTwoWidth },
                                    ]}
                                  />
                                </View>
                              </View>
                            </View>
                          </View>
                        );
                      })
                    )}
                  </View>

                  <ManhattanChart
                    data={manhattanData}
                    chartWidth={chartWidth}
                  />
                  <WormChart data={wormData} chartWidth={chartWidth} />
                </>
              ) : null}
            </>
          )}
        </View>

        {superOverRounds.length > 0 ? (
          <View
            style={[
              styles.superOverScorecardSection,
              {
                backgroundColor: isDark ? "#1E1B4B" : "#F5F3FF",
                borderColor: isDark ? "#7C3AED" : "#C4B5FD",
              },
            ]}
          >
            <Text
              style={[
                styles.superOverScorecardTitle,
                { color: isDark ? "#DDD6FE" : "#5B21B6" },
              ]}
            >
              ⚡ SUPER OVER
            </Text>

            {superOverRounds.map((round) => (
              <View
                key={`super-over-round-${round.round}`}
                style={[
                  styles.superOverRoundCard,
                  {
                    backgroundColor: colors.screen,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.superOverRoundTopRow}>
                  <Text
                    style={[styles.superOverRoundName, { color: colors.text }]}
                  >
                    Round {round.round}
                  </Text>
                  <Text
                    style={[
                      styles.superOverRoundOutcome,
                      { color: colors.primaryLight },
                    ]}
                    numberOfLines={2}
                  >
                    {round.result}
                  </Text>
                </View>

                <View style={styles.superOverScoresRow}>
                  {[round.firstInnings, round.secondInnings].map(
                    (inningsItem, index) => (
                      <View
                        key={`${round.round}-${index}`}
                        style={[
                          styles.superOverScoreBox,
                          {
                            backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.superOverTeamName,
                            { color: colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {inningsItem.battingTeam}
                        </Text>
                        <Text style={styles.superOverScoreText}>
                          {inningsItem.totalRuns}/{inningsItem.totalWicketsDown}
                        </Text>
                        <Text
                          style={[
                            styles.superOverOversText,
                            { color: colors.muted },
                          ]}
                        >
                          {inningsItem.oversDisplay} overs
                        </Text>
                      </View>
                    ),
                  )}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.exportActions}>
          <TouchableOpacity
            style={[styles.exportButton, { backgroundColor: colors.primary }]}
            onPress={shareScorecardImage}
            disabled={isSaving || isSharing}
            accessibilityLabel="Share scorecard image"
            accessibilityRole="button"
          >
            <Text
              style={styles.exportButtonText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              allowFontScaling={false}
            >
              {isSharing ? "Sharing…" : "📤 Share"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.exportOutlineButton,
              {
                backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
                borderColor: colors.primaryLight,
              },
            ]}
            onPress={saveScorecardImage}
            disabled={isSaving || isSharing}
            accessibilityLabel="Save scorecard image"
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.exportOutlineButtonText,
                { color: colors.primaryLight },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              allowFontScaling={false}
            >
              {isSaving ? "Saving…" : "💾 Save"}
            </Text>
          </TouchableOpacity>

          {isSelectedInningsCompleted() && (
            <TouchableOpacity
              style={[
                styles.exportOutlineButton,
                {
                  backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
                  borderColor: colors.primaryLight,
                },
              ]}
              onPress={openPdfPreview}
              accessibilityLabel="Open PDF preview"
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.exportOutlineButtonText,
                  { color: colors.primaryLight },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                allowFontScaling={false}
              >
                📄 PDF
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {canStartSecondInnings && firstInningsData ? (
          <TouchableOpacity
            style={[
              styles.startSecondButton,
              { backgroundColor: colors.primary },
            ]}
            onPress={startSecondInningsFromScorecard}
            accessibilityRole="button"
          >
            <Text style={styles.startSecondButtonText}>Start 2nd Innings</Text>
          </TouchableOpacity>
        ) : null}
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
              paddingTop: Math.max(insets.top, 16),
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
          >
            <Text style={styles.modalIcon}>{noticeIcon}</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {noticeTitle}
            </Text>
            <Text style={[styles.modalMessage, { color: colors.muted }]}>
              {noticeMessage}
            </Text>

            {noticeCanOpenSettings ? (
              <>
                <TouchableOpacity
                  style={[
                    styles.modalButton,
                    { backgroundColor: colors.primary },
                  ]}
                  onPress={openAppSettings}
                  accessibilityRole="button"
                >
                  <Text style={styles.modalButtonText}>Open Settings</Text>
                </TouchableOpacity>

                <TouchableOpacity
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
                  accessibilityRole="button"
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
                style={[
                  styles.modalButton,
                  { backgroundColor: colors.primary },
                ]}
                onPress={closeNotice}
                accessibilityRole="button"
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

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#020617",
  },
  customHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1E293B",
    backgroundColor: "#020617",
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#0F172A",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  headerBtnText: {
    color: "#FFFFFF",
    fontSize: 30,
    lineHeight: 32,
    fontWeight: "800",
  },
  homeText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  headerTitleWrap: {
    alignItems: "center",
    flex: 1,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
  },
  headerSubtitle: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
  },
  container: {
    padding: 14,
    paddingBottom: 32,
  },
  inningsTabs: {
    flexDirection: "row",
    backgroundColor: "#0F172A",
    borderRadius: 999,
    padding: 4,
    borderWidth: 1,
    borderColor: "#1E293B",
    marginBottom: 12,
  },
  inningsTab: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 9,
    alignItems: "center",
  },
  inningsTabActive: {
    backgroundColor: "#16A34A",
    borderWidth: 1,
    borderColor: "#22C55E",
  },
  inningsTabText: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "900",
  },
  inningsTabTextActive: {
    color: "#FFFFFF",
  },
  summaryCard: {
    backgroundColor: "#0F172A",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#1E293B",
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  summaryHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  summaryTeamBlock: {
    flex: 1,
    minWidth: 0,
  },
  summaryScoreBlock: {
    alignItems: "flex-end",
    minWidth: 116,
  },
  teamName: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "900",
  },
  bigScore: {
    color: "#22C55E",
    fontSize: 38,
    fontWeight: "900",
    lineHeight: 42,
  },
  summaryLine: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "900",
    marginTop: 2,
  },
  scoreMetaRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  scoreMetaChip: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1E293B",
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: "#334155",
  },
  scoreMetaLabel: {
    fontSize: 9,
    fontWeight: "900",
    textTransform: "uppercase",
    textAlign: "center",
    width: "100%",
    includeFontPadding: false,
  },
  scoreMetaValue: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    marginTop: 3,
  },
  vsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  vsBadge: {
    backgroundColor: "#16A34A",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 8,
  },
  vsBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
  scorecardResultBanner: {
    backgroundColor: "#14532D",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#22C55E",
  },
  scorecardResultText: {
    color: "#DCFCE7",
    fontSize: 13,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: 20,
  },
  scorecardSummaryButton: {
    backgroundColor: "#22C55E",
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignItems: "center",
    marginTop: 10,
  },
  scorecardSummaryButtonText: {
    color: "#052E16",
    fontSize: 12,
    fontWeight: "900",
  },
  opponentName: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "900",
    flex: 1,
  },
  targetInfoText: {
    color: "#FACC15",
    fontSize: 12,
    fontWeight: "900",
    marginTop: 12,
    textAlign: "center",
  },
  statRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#0F172A",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  statLabel: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  statValue: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
    marginTop: 2,
  },

  chartCard: {
    alignSelf: "center",
    backgroundColor: "#0F172A",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1E293B",
    marginTop: 14,
  },
  chartTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
  chartSubtitle: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
    marginBottom: 8,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    marginTop: 18,
    marginBottom: 8,
  },
  tableCard: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E293B",
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: "#1E293B",
  },
  nameCell: {
    flex: 2.7,
    paddingRight: 6,
    minWidth: 0,
  },
  nameCellText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "800",
    flexShrink: 1,
    flexGrow: 0,
    includeFontPadding: false,
  },
  playerName: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
    flexShrink: 1,
  },
  dismissalText: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
  },
  cell: {
    flex: 0.9,
    flexBasis: 0,
    minWidth: 0,
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
    includeFontPadding: false,
  },
  headerText: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "900",
  },
  emptyText: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "700",
    padding: 12,
  },
  partnershipCard: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  partnershipVisualCard: {
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  partnershipHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 12,
  },
  partnershipLabel: {
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  partnershipMeta: {
    fontSize: 11,
    fontWeight: "800",
  },
  partnershipScoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  partnershipBatterSide: {
    flex: 1,
    minWidth: 0,
  },
  partnershipBatterName: {
    width: "100%",
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "900",
    flexShrink: 1,
    includeFontPadding: false,
  },
  partnershipBatterScore: {
    color: "#22C55E",
    fontSize: 18,
    fontWeight: "900",
    marginTop: 4,
  },
  partnershipBatterBalls: {
    fontSize: 11,
    fontWeight: "800",
  },
  partnershipTrack: {
    height: 7,
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 8,
  },
  partnershipLeftBar: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#22C55E",
  },
  partnershipRightBar: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#38BDF8",
    alignSelf: "flex-end",
  },
  partnershipTotalCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  partnershipTotalRuns: {
    color: "#16A34A",
    fontSize: 24,
    fontWeight: "900",
  },
  partnershipTotalBalls: {
    fontSize: 10,
    fontWeight: "900",
    marginTop: 1,
  },
  extrasCard: {
    backgroundColor: "#0F172A",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  extrasText: {
    color: "#FACC15",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  totalExtrasText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 6,
  },
  extrasInlineCard: {
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  extrasInlineTotal: {
    fontSize: 13,
    fontWeight: "900",
  },
  extrasInlineBreakdown: {
    flex: 1,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "right",
  },
  fowCard: {
    backgroundColor: "#0F172A",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  fowText: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
  fowItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    marginBottom: 8,
  },
  fowScoreBadge: {
    minWidth: 58,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: "center",
    marginRight: 10,
  },
  fowScoreText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  fowBatterWrap: {
    flex: 1,
  },
  fowBatterName: {
    fontSize: 13,
    fontWeight: "900",
  },
  fowDetail: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
  },
  timelineWrap: {
    paddingVertical: 8,
    paddingRight: 12,
  },
  ballChip: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 8,
    borderRadius: 17,
    backgroundColor: "#1E293B",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 6,
    borderWidth: 1,
    borderColor: "#334155",
  },
  ballChipText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  fourBallChip: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  sixBallChip: {
    backgroundColor: "#16A34A",
    borderColor: "#16A34A",
  },
  extraBallChip: {
    backgroundColor: "#FACC15",
    borderColor: "#FACC15",
  },
  wicketBallChip: {
    backgroundColor: "#DC2626",
    borderColor: "#DC2626",
  },

  sectionTabs: {
    flexDirection: "row",
    borderRadius: 999,
    padding: 4,
    borderWidth: 1,
    marginTop: 12,
    marginBottom: 2,
  },
  sectionTab: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTabInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "100%",
  },
  sectionTabIcon: {
    fontSize: 12,
    marginRight: 3,
  },
  sectionTabText: {
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
    flexShrink: 1,
  },
  oversCard: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  overItem: {
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  overTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  overTopInfo: {
    flex: 1,
    minWidth: 0,
  },
  overTitle: {
    fontSize: 16,
    fontWeight: "900",
  },
  overBowler: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 3,
    flexShrink: 1,
  },
  overScoreBox: {
    flexShrink: 0,
    minWidth: 48,
    alignItems: "center",
  },
  overRuns: {
    color: "#22C55E",
    fontSize: 24,
    fontWeight: "900",
  },
  overRunsLabel: {
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  overBallsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 12,
    paddingBottom: 4,
  },
  overBallChip: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
  overBallText: {
    fontSize: 12,
    fontWeight: "900",
  },
  overFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  overFooterText: {
    fontSize: 11,
    fontWeight: "800",
  },
  captureWrap: {
    marginHorizontal: -14,
    marginTop: -14,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 18,
  },
  superOverScorecardSection: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    marginTop: 14,
  },
  superOverScorecardTitle: {
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.8,
  },
  superOverRoundCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    marginTop: 10,
  },
  superOverRoundTopRow: {
    alignItems: "center",
  },
  superOverRoundName: {
    fontSize: 13,
    fontWeight: "900",
  },
  superOverRoundOutcome: {
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 2,
  },
  superOverScoresRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 9,
  },
  superOverScoreBox: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 11,
    padding: 9,
    alignItems: "center",
  },
  superOverTeamName: {
    width: "100%",
    fontSize: 11,
    fontWeight: "900",
    textAlign: "center",
  },
  superOverScoreText: {
    color: "#22C55E",
    fontSize: 20,
    fontWeight: "900",
    marginTop: 4,
  },
  superOverOversText: {
    fontSize: 9,
    fontWeight: "800",
    marginTop: 2,
  },
  exportActions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
    marginTop: 14,
  },
  exportButton: {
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
  exportButtonText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  exportOutlineButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  exportOutlineButtonText: {
    width: "100%",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    justifyContent: "center",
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
  startSecondButton: {
    backgroundColor: "#16A34A",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
  },
  startSecondButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  imageCaptureCard: {
    padding: 14,
    borderRadius: 18,
  },
  exportBallsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    paddingTop: 12,
    paddingBottom: 4,
  },
  currentPlayerRow: {
    borderRadius: 10,
  },
  playerNameBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
    alignSelf: "flex-start",
    maxWidth: "100%",
  },
  strikerBadge: {
    color: "#FFFFFF",
    backgroundColor: "#16A34A",
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 5,
    paddingVertical: 1,
    fontSize: 8,
    fontWeight: "900",
    marginLeft: 5,
  },
  nonStrikerBadge: {
    color: "#FFFFFF",
    backgroundColor: "#2563EB",
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 5,
    paddingVertical: 1,
    fontSize: 8,
    fontWeight: "900",
    marginLeft: 5,
  },
  currentBowlerBadge: {
    color: "#FFFFFF",
    backgroundColor: "#16A34A",
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 5,
    paddingVertical: 1,
    fontSize: 8,
    fontWeight: "900",
    marginLeft: 5,
  },
});
