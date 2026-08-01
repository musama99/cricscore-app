import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useMemo, useRef, useState } from "react";
import {
  Image,
  ImageBackground,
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
import ViewShot from "react-native-view-shot";

import { useAppTheme } from "@/utils/theme-context";

const APP_LOGO = require("@/assets/images/app-logo.png");

const THEME_BACKGROUNDS = {
  stadium: require("@/assets/images/posters/stadium-theme.png"),
  premium: require("@/assets/images/posters/premium-theme.png"),
  minimal: require("@/assets/images/posters/minimal-theme.png"),
};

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
  team: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
};

type BowlerStat = {
  name: string;
  team: string;
  runs: number;
  legalBalls: number;
  wickets: number;
};

type PosterTheme = "stadium" | "premium" | "minimal";

type ThemeConfig = {
  key: PosterTheme;
  label: string;
  accent: string;
  accentDark: string;
  text: string;
  muted: string;
  card: string;
  cardSoft: string;
  border: string;
  teamA: string;
  teamB: string;
  buttonText: string;
  overlay: string;
};

const THEME_CONFIGS: Record<PosterTheme, ThemeConfig> = {
  stadium: {
    key: "stadium",
    label: "Stadium",
    accent: "#8BE12D",
    accentDark: "#3F7D14",
    text: "#FFFFFF",
    muted: "#CBD5E1",
    card: "rgba(2,6,23,0.62)",
    cardSoft: "rgba(15,23,42,0.72)",
    border: "rgba(132,204,22,0.46)",
    teamA: "#174EA6",
    teamB: "#B91C1C",
    buttonText: "#052E16",
    overlay: "rgba(0,0,0,0.2)",
  },
  premium: {
    key: "premium",
    label: "Premium",
    accent: "#FBBF24",
    accentDark: "#B45309",
    text: "#FFFFFF",
    muted: "#E5E7EB",
    card: "rgba(0,0,0,0.52)",
    cardSoft: "rgba(24,24,27,0.72)",
    border: "rgba(251,191,36,0.5)",
    teamA: "#111827",
    teamB: "#7F1D1D",
    buttonText: "#1F1300",
    overlay: "rgba(0,0,0,0.08)",
  },
  minimal: {
    key: "minimal",
    label: "Minimal",
    accent: "#2563EB",
    accentDark: "#1E40AF",
    text: "#0F172A",
    muted: "#475569",
    card: "rgba(255,255,255,0.88)",
    cardSoft: "rgba(239,246,255,0.9)",
    border: "rgba(37,99,235,0.26)",
    teamA: "#1D4ED8",
    teamB: "#DC2626",
    buttonText: "#FFFFFF",
    overlay: "rgba(255,255,255,0.06)",
  },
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

const oversFromBalls = (legalBalls: number) =>
  `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

const shortTeamName = (name?: string) => {
  const text = String(name || "Team").trim();
  if (text.length <= 12) return text;

  const initials = text
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 4)
    .toUpperCase();

  return initials || text.slice(0, 12).toUpperCase();
};

const getInitial = (name?: string) =>
  (
    String(name || "C")
      .trim()
      .charAt(0) || "C"
  ).toUpperCase();

const formatPosterDate = (value?: string) => {
  if (!value) return new Date().toLocaleDateString();

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const splitResult = (message: string) => {
  const cleaned = message.trim().replace(/\.$/, "");
  const match = cleaned.match(/^(.*?)\s+won by\s+(.*)$/i);

  if (!match) {
    return {
      winner: "",
      margin: cleaned.toUpperCase(),
      full: cleaned,
    };
  }

  return {
    winner: match[1].trim(),
    margin: `WON BY ${match[2].trim().toUpperCase()}`,
    full: cleaned,
  };
};

const getBattingStats = (innings: InningsSnapshot | null): BatterStat[] => {
  if (!innings) return [];

  const stats: Record<string, BatterStat> = {};

  const ensure = (name?: string) => {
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
    ensure(ball.striker);
    ensure(ball.nonStriker);
    ensure(ball.dismissedPlayer);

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

  ensure(innings.striker);
  ensure(innings.nonStriker);

  return Object.values(stats);
};

const getBowlingStats = (innings: InningsSnapshot | null): BowlerStat[] => {
  if (!innings) return [];

  const stats: Record<string, BowlerStat> = {};

  const ensure = (name?: string) => {
    if (!name) return;
    if (!stats[name]) {
      stats[name] = {
        name,
        team: innings.bowlingTeam,
        runs: 0,
        legalBalls: 0,
        wickets: 0,
      };
    }
  };

  innings.balls.forEach((ball) => {
    ensure(ball.bowler);
    if (!ball.bowler) return;

    if (ball.isLegal) stats[ball.bowler].legalBalls += 1;

    if (ball.deliveryType !== "bye" && ball.deliveryType !== "legBye") {
      stats[ball.bowler].runs += ball.teamRuns;
    }

    if (ball.isWicket && ball.wicketType !== "runOut") {
      stats[ball.bowler].wickets += 1;
    }
  });

  return Object.values(stats);
};

const getPlayerOfMatch = (batters: BatterStat[], bowlers: BowlerStat[]) => {
  const topBatter = [...batters].sort((a, b) => b.runs - a.runs)[0];
  const topBowler = [...bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs,
  )[0];

  const batterScore = topBatter
    ? topBatter.runs + topBatter.fours * 2 + topBatter.sixes * 3
    : 0;
  const bowlerScore = topBowler
    ? topBowler.wickets * 26 - topBowler.runs * 0.35
    : 0;

  if (topBowler && bowlerScore > batterScore) {
    return {
      name: topBowler.name,
      detail: `${topBowler.wickets}/${topBowler.runs}`,
      subDetail: `${oversFromBalls(topBowler.legalBalls)} overs`,
    };
  }

  if (topBatter) {
    return {
      name: topBatter.name,
      detail: `${topBatter.runs} (${topBatter.balls})`,
      subDetail: `${topBatter.fours} fours  |  ${topBatter.sixes} sixes`,
    };
  }

  return {
    name: "Player",
    detail: "0 (0)",
    subDetail: "0 fours  |  0 sixes",
  };
};

export default function MatchPosterScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams();
  const posterRef = useRef<any>(null);

  const [theme, setTheme] = useState<PosterTheme>("stadium");
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [noticeCanOpenSettings, setNoticeCanOpenSettings] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const matchName = String(params.matchName || "Match");
  const resultMessage = String(
    params.matchResultMessage || "Match completed",
  ).replace(/\.$/, "");
  const posterDate = formatPosterDate(
    String(params.matchDate || params.date || params.updatedAt || ""),
  );

  const firstInnings = useMemo(
    () => parseSnapshot(params.firstInningsData),
    [params.firstInningsData],
  );

  const secondInnings = useMemo(
    () => parseSnapshot(params.secondInningsData),
    [params.secondInningsData],
  );

  const allBatters = useMemo(
    () =>
      [
        ...getBattingStats(firstInnings),
        ...getBattingStats(secondInnings),
      ].sort((a, b) => b.runs - a.runs),
    [firstInnings, secondInnings],
  );

  const allBowlers = useMemo(
    () =>
      [
        ...getBowlingStats(firstInnings),
        ...getBowlingStats(secondInnings),
      ].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs),
    [firstInnings, secondInnings],
  );

  const playerOfMatch = useMemo(
    () => getPlayerOfMatch(allBatters, allBowlers),
    [allBatters, allBowlers],
  );

  const posterWidth = Math.min(Math.max(width - 28, 280), 430);
  const posterHeight = posterWidth * (16 / 9);
  const matchType = firstInnings?.totalOvers
    ? `${firstInnings.totalOvers} Overs Match`
    : "Cricket Match";
  const result = splitResult(resultMessage);
  const activeTheme = THEME_CONFIGS[theme];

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

  const capturePoster = async () => {
    if (!posterRef.current?.capture) {
      throw new Error("Poster is not ready yet.");
    }

    return posterRef.current.capture();
  };

  const sharePoster = async () => {
    if (isSharing || isSaving) return;

    let uri: string | null = null;
    setIsSharing(true);

    try {
      const capturedUri = await capturePoster();

      if (!capturedUri) {
        throw new Error("Poster capture did not return a file.");
      }

      uri = capturedUri;
      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        showNotice(
          "Sharing Unavailable",
          "Sharing is not available on this device.",
        );
        return;
      }

      await Sharing.shareAsync(capturedUri, {
        dialogTitle: `${matchName} Poster`,
        mimeType: "image/png",
      });
    } catch {
      showNotice(
        "Share Failed",
        "Could not share the match poster. Please try again.",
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

  const savePoster = async () => {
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
            "Permission Blocked",
            "Photo access is blocked for CricScore. Open app settings, allow photo access, and then try saving the poster again.",
            true,
          );
        } else {
          showNotice(
            "Permission Required",
            "Please allow photo access to save the match poster.",
          );
        }

        return;
      }

      const capturedUri = await capturePoster();

      if (!capturedUri) {
        throw new Error("Poster capture did not return a file.");
      }

      uri = capturedUri;
      await MediaLibrary.saveToLibraryAsync(capturedUri);

      showNotice(
        "Poster Saved",
        "Match poster has been saved to your gallery.",
      );
    } catch {
      showNotice(
        "Save Failed",
        "Could not save the match poster. Please try again.",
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

  if (!firstInnings || !secondInnings) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Poster Unavailable
          </Text>
          <Text style={[styles.emptyMessage, { color: colors.muted }]}>
            Match poster is available after the full match is completed.
          </Text>
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            onPress={() => router.back()}
            accessibilityLabel="Go back"
            hitSlop={10}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const scoreOne = `${firstInnings.totalRuns}/${firstInnings.totalWicketsDown}`;
  const scoreTwo = `${secondInnings.totalRuns}/${secondInnings.totalWicketsDown}`;
  const teamOneShort = shortTeamName(firstInnings.battingTeam);
  const teamTwoShort = shortTeamName(secondInnings.battingTeam);

  const renderBrand = (config: ThemeConfig, compact = false) => (
    <View style={styles.brandWrap}>
      <View
        style={[
          styles.logoGlow,
          {
            borderColor: config.accent,
            backgroundColor:
              config.key === "minimal"
                ? "rgba(255,255,255,0.84)"
                : "rgba(2,6,23,0.42)",
          },
          compact && styles.logoGlowCompact,
        ]}
      >
        <Image source={APP_LOGO} style={styles.appLogo} resizeMode="contain" />
      </View>

      <Text
        style={[
          styles.brand,
          { color: config.accent },
          compact && styles.brandCompact,
        ]}
        numberOfLines={1}
      >
        CRIC<Text style={{ color: config.text }}>SCORE</Text>
      </Text>

      {!compact ? (
        <Text style={[styles.brandSub, { color: config.muted }]}>
          LIVE CRICKET SCORE
        </Text>
      ) : null}
    </View>
  );

  const renderPlayerAvatar = (config: ThemeConfig, compact = false) => (
    <View
      style={[
        styles.playerAvatar,
        compact && styles.playerAvatarCompact,
        {
          borderColor: config.accent,
          backgroundColor: config.key === "minimal" ? "#E2E8F0" : "#111827",
        },
      ]}
    >
      <View
        style={[
          styles.avatarHead,
          compact && styles.avatarHeadCompact,
          { backgroundColor: config.key === "minimal" ? "#94A3B8" : "#A3A3A3" },
        ]}
      />
      <View
        style={[
          styles.avatarBody,
          compact && styles.avatarBodyCompact,
          { backgroundColor: config.key === "minimal" ? "#CBD5E1" : "#737373" },
        ]}
      />
    </View>
  );

  const renderScoreSide = (
    name: string,
    score: string,
    overs: string,
    side: "left" | "right",
    config: ThemeConfig,
  ) => (
    <View style={styles.scoreSide}>
      <View
        style={[
          styles.teamBadge,
          {
            backgroundColor: side === "left" ? config.teamA : config.teamB,
            borderColor:
              config.key === "minimal" ? config.border : config.accent,
          },
        ]}
      >
        <Text style={styles.teamBadgeInitial}>{getInitial(name)}</Text>
      </View>
      <Text
        style={[styles.scoreTeamName, { color: config.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
      >
        {shortTeamName(name).toUpperCase()}
      </Text>
      <Text
        style={[styles.scoreValue, { color: config.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
      >
        {score}
      </Text>
      <Text
        style={[styles.posterOvers, { color: config.muted }]}
        numberOfLines={1}
      >
        ({overs} overs)
      </Text>
    </View>
  );

  const renderWinnerLine = (
    config: ThemeConfig,
    style: "stadium" | "premium" | "minimal",
  ) => {
    if (style === "minimal") {
      return (
        <View style={styles.minimalWinnerArea}>
          {result.winner ? (
            <View
              style={[
                styles.minimalWinnerPill,
                { backgroundColor: config.accentDark },
              ]}
            >
              <Text
                style={styles.minimalWinnerText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
              >
                {result.winner.toUpperCase()}
              </Text>
            </View>
          ) : null}
          <Text
            style={[styles.minimalResultText, { color: config.text }]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
          >
            {result.margin}
          </Text>
        </View>
      );
    }

    if (style === "premium") {
      return (
        <View style={styles.premiumResultBlock}>
          {result.winner ? (
            <Text
              style={[styles.premiumWinnerTeam, { color: config.accent }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {result.winner.toUpperCase()}
            </Text>
          ) : null}
          <Text
            style={[styles.premiumResultLine, { color: config.text }]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
          >
            {result.margin.includes("WON BY") ? (
              <>
                WON BY{" "}
                <Text style={{ color: config.accent }}>
                  {result.margin.replace("WON BY ", "")}
                </Text>
              </>
            ) : (
              result.margin
            )}
          </Text>
        </View>
      );
    }

    return (
      <>
        {result.winner ? (
          <View
            style={[styles.winnerBrush, { backgroundColor: config.accent }]}
          >
            <Text
              style={styles.winnerBrushText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
            >
              {result.winner.toUpperCase()}
            </Text>
          </View>
        ) : null}
        <Text
          style={[styles.resultLine, { color: config.text }]}
          numberOfLines={2}
          adjustsFontSizeToFit
        >
          {result.margin.includes("WON BY") ? (
            <>
              WON BY{" "}
              <Text style={{ color: config.accent }}>
                {result.margin.replace("WON BY ", "")}
              </Text>
            </>
          ) : (
            result.margin
          )}
        </Text>
      </>
    );
  };

  const renderPomCard = (
    config: ThemeConfig,
    variant: "stadium" | "premium" | "minimal",
  ) => (
    <View
      style={[
        styles.pomCard,
        variant === "stadium" && styles.stadiumPomCard,
        variant === "premium" && styles.premiumPomCard,
        variant === "minimal" && styles.minimalPomCard,
        {
          backgroundColor:
            variant === "minimal" ? config.card : config.cardSoft,
          borderColor: config.border,
        },
      ]}
    >
      <Text
        style={[
          styles.pomLabel,
          { color: variant === "minimal" ? config.accentDark : config.accent },
        ]}
        numberOfLines={1}
      >
        ★ PLAYER OF THE MATCH ★
      </Text>
      <View
        style={[styles.pomRow, variant === "stadium" && styles.stadiumPomRow]}
      >
        {renderPlayerAvatar(config, variant === "stadium")}
        <View style={styles.pomInfo}>
          <Text
            style={[
              styles.pomName,
              variant === "stadium" && styles.stadiumPomName,
              { color: config.text },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
          >
            {playerOfMatch.name.toUpperCase()}
          </Text>
          <Text
            style={[
              styles.pomDetail,
              variant === "stadium" && styles.stadiumPomDetail,
              { color: config.accent },
            ]}
            numberOfLines={1}
          >
            {playerOfMatch.detail}
          </Text>
          <Text
            style={[
              styles.pomSub,
              variant === "stadium" && styles.stadiumPomSub,
              { color: config.text },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
          >
            {playerOfMatch.subDetail.toUpperCase()}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderFooter = (config: ThemeConfig) => (
    <View
      style={[
        styles.footerStrip,
        {
          backgroundColor:
            config.key === "minimal"
              ? "rgba(255,255,255,0.78)"
              : "rgba(2,6,23,0.72)",
        },
      ]}
    >
      <Text
        style={[styles.footerBrand, { color: config.text }]}
        numberOfLines={1}
      >
        SHARED VIA <Text style={{ color: config.accent }}>CRICSCORE</Text>
      </Text>
    </View>
  );

  const renderStadiumPoster = (config: ThemeConfig) => (
    <ImageBackground
      source={THEME_BACKGROUNDS.stadium}
      resizeMode="cover"
      style={styles.poster}
      imageStyle={styles.posterBgImage}
    >
      <View
        style={[styles.posterOverlay, { backgroundColor: config.overlay }]}
      />
      <View style={styles.stadiumContent}>
        {renderBrand(config)}
        <View
          style={[
            styles.matchTypeBadge,
            { backgroundColor: "rgba(63,125,20,0.92)" },
          ]}
        >
          <Text style={styles.matchTypeText} numberOfLines={1}>
            {matchType.toUpperCase()}
          </Text>
        </View>
        <Text
          style={[styles.fullTimeText, { color: config.text }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.55}
        >
          {matchName}
        </Text>
        <View style={styles.scoreRow}>
          {renderScoreSide(
            firstInnings.battingTeam,
            scoreOne,
            firstInnings.oversDisplay,
            "left",
            config,
          )}
          <View style={styles.vsPill}>
            <Text style={[styles.vsText, { color: config.text }]}>VS</Text>
          </View>
          {renderScoreSide(
            secondInnings.battingTeam,
            scoreTwo,
            secondInnings.oversDisplay,
            "right",
            config,
          )}
        </View>
        {renderWinnerLine(config, "stadium")}
        {renderPomCard(config, "stadium")}
        <Text
          style={[styles.posterDate, { color: config.text }]}
          numberOfLines={1}
        >
          Generated: {posterDate}
        </Text>
      </View>
      {renderFooter(config)}
    </ImageBackground>
  );

  const renderPremiumPoster = (config: ThemeConfig) => (
    <ImageBackground
      source={THEME_BACKGROUNDS.premium}
      resizeMode="cover"
      style={styles.poster}
      imageStyle={styles.posterBgImage}
    >
      <View
        style={[styles.posterOverlay, { backgroundColor: config.overlay }]}
      />
      <View style={styles.premiumContent}>
        {renderBrand(config, true)}
        <View
          style={[
            styles.matchTypeBadge,
            styles.premiumMatchBadge,
            { backgroundColor: config.accent },
          ]}
        >
          <Text
            style={[styles.matchTypeText, { color: "#111827" }]}
            numberOfLines={1}
          >
            {matchType.toUpperCase()}
          </Text>
        </View>
        <Text
          style={[styles.fullTimePremium, { color: config.accent }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.55}
        >
          {matchName}
        </Text>
        <View
          style={[
            styles.premiumScoreCard,
            { backgroundColor: config.card, borderColor: config.border },
          ]}
        >
          <View style={styles.premiumTeamsRow}>
            <View style={styles.premiumTeamSide}>
              <Text
                style={[styles.premiumTeamName, { color: config.accent }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
              >
                {teamOneShort.toUpperCase()}
              </Text>
              <Text
                style={[styles.premiumScore, { color: config.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
              >
                {scoreOne}
              </Text>
              <Text
                style={[styles.posterOvers, { color: config.muted }]}
                numberOfLines={1}
              >
                ({firstInnings.oversDisplay} overs)
              </Text>
            </View>
            <View
              style={[styles.premiumVsCircle, { borderColor: config.accent }]}
            >
              <Text
                style={[styles.premiumVsText, { color: config.accent }]}
                numberOfLines={1}
              >
                VS
              </Text>
            </View>
            <View style={styles.premiumTeamSide}>
              <Text
                style={[styles.premiumTeamName, { color: config.accent }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
              >
                {teamTwoShort.toUpperCase()}
              </Text>
              <Text
                style={[styles.premiumScore, { color: config.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
              >
                {scoreTwo}
              </Text>
              <Text
                style={[styles.posterOvers, { color: config.muted }]}
                numberOfLines={1}
              >
                ({secondInnings.oversDisplay} overs)
              </Text>
            </View>
          </View>
        </View>
        {renderWinnerLine(config, "premium")}
        {renderPomCard(config, "premium")}
        <Text
          style={[styles.posterDate, { color: config.text }]}
          numberOfLines={1}
        >
          Generated: {posterDate}
        </Text>
      </View>
      {renderFooter(config)}
    </ImageBackground>
  );

  const renderMinimalPoster = (config: ThemeConfig) => (
    <ImageBackground
      source={THEME_BACKGROUNDS.minimal}
      resizeMode="cover"
      style={styles.poster}
      imageStyle={styles.posterBgImage}
    >
      <View
        style={[styles.posterOverlay, { backgroundColor: config.overlay }]}
      />
      <View style={styles.minimalContent}>
        {renderBrand(config, true)}
        <View
          style={[
            styles.matchTypeBadge,
            { backgroundColor: config.accentDark },
          ]}
        >
          <Text style={styles.matchTypeText} numberOfLines={1}>
            {matchType.toUpperCase()}
          </Text>
        </View>
        <Text
          style={[styles.fullTimeMinimal, { color: config.accentDark }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.55}
        >
          {matchName}
        </Text>
        <View style={styles.minimalScoreGrid}>
          <View
            style={[
              styles.minimalTeamCard,
              { borderColor: config.border, backgroundColor: config.card },
            ]}
          >
            <Text
              style={[styles.minimalTeamName, { color: config.teamA }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
            >
              {teamOneShort.toUpperCase()}
            </Text>
            <Text
              style={[styles.minimalScore, { color: config.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
            >
              {scoreOne}
            </Text>
            <Text
              style={[styles.posterOvers, { color: config.muted }]}
              numberOfLines={1}
            >
              ({firstInnings.oversDisplay} overs)
            </Text>
          </View>
          <View
            style={[styles.minimalVsCircle, { borderColor: config.border }]}
          >
            <Text style={[styles.minimalVs, { color: config.accentDark }]}>
              VS
            </Text>
          </View>
          <View
            style={[
              styles.minimalTeamCard,
              { borderColor: config.border, backgroundColor: config.card },
            ]}
          >
            <Text
              style={[styles.minimalTeamName, { color: config.teamB }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
            >
              {teamTwoShort.toUpperCase()}
            </Text>
            <Text
              style={[styles.minimalScore, { color: config.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
            >
              {scoreTwo}
            </Text>
            <Text
              style={[styles.posterOvers, { color: config.muted }]}
              numberOfLines={1}
            >
              ({secondInnings.oversDisplay} overs)
            </Text>
          </View>
        </View>
        {renderWinnerLine(config, "minimal")}
        {renderPomCard(config, "minimal")}
        <Text
          style={[styles.posterDate, { color: config.text }]}
          numberOfLines={1}
        >
          Generated: {posterDate}
        </Text>
      </View>
      {renderFooter(config)}
    </ImageBackground>
  );

  const renderPoster = (config: ThemeConfig) => {
    if (config.key === "premium") return renderPremiumPoster(config);
    if (config.key === "minimal") return renderMinimalPoster(config);
    return renderStadiumPoster(config);
  };

  const renderThemePreview = (config: ThemeConfig) => {
    const selected = theme === config.key;

    return (
      <TouchableOpacity
        key={config.key}
        activeOpacity={0.85}
        style={[
          styles.themeCard,
          {
            borderColor: selected ? config.accent : colors.border,
            backgroundColor: colors.card,
          },
        ]}
        onPress={() => setTheme(config.key)}
        accessibilityLabel={`Use ${config.label} poster theme`}
        accessibilityState={{ selected }}
        accessibilityRole="button"
      >
        <View style={styles.themePreview}>
          <Image
            source={THEME_BACKGROUNDS[config.key]}
            resizeMode="cover"
            style={styles.themePreviewTopImage}
          />
          <View
            style={[
              StyleSheet.absoluteFillObject,
              {
                backgroundColor:
                  config.key === "minimal"
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(0,0,0,0.1)",
              },
            ]}
          />
          {selected ? (
            <View
              style={[styles.themeCheck, { backgroundColor: config.accent }]}
            >
              <Text
                style={[styles.themeCheckText, { color: config.buttonText }]}
              >
                ✓
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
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
          accessibilityLabel="Go back"
          hitSlop={10}
          accessibilityRole="button"
        >
          <Text style={[styles.headerBtnText, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Match Poster
          </Text>
          <Text
            style={[styles.headerSubtitle, { color: colors.muted }]}
            numberOfLines={1}
          >
            {matchName}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={savePoster}
          disabled={isSaving || isSharing}
          accessibilityLabel="Save poster"
          hitSlop={10}
          accessibilityRole="button"
        >
          <Text style={[styles.downloadText, { color: colors.text }]}>
            {isSaving ? "…" : "⇩"}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            width: "100%",
            maxWidth: 720,
            alignSelf: "center",
            backgroundColor: colors.background,
          },
        ]}
      >
        <ViewShot
          key={`poster-${activeTheme.key}`}
          ref={posterRef}
          options={{ format: "png", quality: 1, result: "tmpfile" }}
          style={[
            styles.posterShot,
            {
              width: posterWidth,
              height: posterHeight,
              backgroundColor:
                activeTheme.key === "minimal" ? "#FFFFFF" : "#020617",
            },
          ]}
        >
          {renderPoster(activeTheme)}
        </ViewShot>

        <View
          style={[
            styles.themePanel,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.themePanelTitle, { color: colors.text }]}>
            CHOOSE THEME
          </Text>
          <View style={styles.themeCardsRow}>
            {Object.values(THEME_CONFIGS).map(renderThemePreview)}
          </View>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[
              styles.saveButton,
              {
                backgroundColor: isDark ? "#020617" : "#F8FAFC",
                borderColor: activeTheme.accent,
              },
            ]}
            onPress={savePoster}
            disabled={isSaving || isSharing}
            accessibilityLabel="Save poster"
            accessibilityRole="button"
          >
            <Text
              style={[styles.saveButtonText, { color: activeTheme.accent }]}
            >
              {isSaving ? "Saving..." : "⇩ Save Poster"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.shareButton,
              { backgroundColor: activeTheme.accent },
            ]}
            onPress={sharePoster}
            disabled={isSaving || isSharing}
            accessibilityLabel="Share poster"
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.shareButtonText,
                { color: activeTheme.buttonText },
              ]}
            >
              {isSharing ? "Sharing..." : "⌯ Share Poster"}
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
            <Text style={styles.modalIcon}>🖼</Text>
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
  downloadText: {
    fontSize: 24,
    fontWeight: "900",
    marginTop: -3,
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 10,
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
    alignItems: "center",
    padding: 14,
    paddingBottom: 28,
  },
  posterShot: {
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.42)",
  },
  poster: {
    flex: 1,
    overflow: "hidden",
  },
  posterBgImage: {
    borderRadius: 20,
  },
  posterOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  stadiumContent: {
    flex: 1,
    position: "relative",
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 86,
  },
  premiumContent: {
    flex: 1,
    position: "relative",
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 86,
  },
  minimalContent: {
    flex: 1,
    position: "relative",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 86,
  },
  brandWrap: {
    alignItems: "center",
    flexShrink: 0,
  },
  logoGlow: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#84CC16",
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 5,
  },
  logoGlowCompact: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  appLogo: {
    width: 34,
    height: 34,
  },
  brand: {
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: 1.4,
    marginTop: 4,
  },
  brandCompact: {
    fontSize: 20,
    marginTop: 3,
  },
  brandSub: {
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 1.7,
    marginTop: -1,
  },
  matchTypeBadge: {
    alignSelf: "center",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginTop: 8,
    maxWidth: "88%",
  },
  premiumMatchBadge: {
    paddingVertical: 6,
    marginTop: 9,
  },
  matchTypeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  fullTimeText: {
    fontSize: 35,
    includeFontPadding: false,
    fontStyle: "italic",
    fontWeight: "500",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 3,
  },
  fullTimePremium: {
    fontSize: 34,
    fontStyle: "italic",
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 1.1,
    marginTop: 9,
    marginBottom: 8,
  },
  fullTimeMinimal: {
    fontSize: 33,
    includeFontPadding: false,
    fontStyle: "italic",
    fontWeight: "600",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 9,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    width: "100%",
    marginTop: 2,
  },
  scoreSide: {
    width: "40%",
    flexGrow: 0,
    flexShrink: 0,
    alignItems: "center",
  },
  teamBadge: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 6,
  },
  teamBadgeInitial: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900",
  },
  scoreTeamName: {
    width: "100%",
    fontSize: 11,
    includeFontPadding: false,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 7,
    textTransform: "uppercase",
  },
  scoreValue: {
    width: "100%",
    fontSize: 26,
    includeFontPadding: false,
    fontWeight: "900",
    marginTop: 4,
    textAlign: "center",
  },
  vsPill: {
    width: "20%",
    flexGrow: 0,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 50,
  },
  vsText: {
    fontSize: 22,
    includeFontPadding: false,
    fontWeight: "900",
    textAlign: "center",
  },
  posterOvers: {
    fontSize: 10,
    includeFontPadding: false,
    fontWeight: "800",
    marginTop: -1,
    textTransform: "uppercase",
    textAlign: "center",
  },
  winnerBrush: {
    alignSelf: "center",
    minWidth: 145,
    maxWidth: "88%",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    alignItems: "center",
    marginTop: 7,
  },
  winnerBrushText: {
    color: "#111827",
    fontSize: 13,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  resultLine: {
    fontSize: 23,
    includeFontPadding: false,
    lineHeight: 28,
    fontWeight: "900",
    letterSpacing: 1,
    textAlign: "center",
    marginTop: 8,
  },
  premiumScoreCard: {
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 10,
    marginTop: 2,
  },
  premiumTeamsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  premiumTeamSide: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
  },
  premiumTeamName: {
    width: "100%",
    fontSize: 15,
    fontWeight: "900",
    textTransform: "uppercase",
    textAlign: "center",
    marginBottom: 6,
  },
  premiumScore: {
    width: "100%",
    fontSize: 27,
    fontWeight: "900",
    textAlign: "center",
  },
  premiumVsCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    flexShrink: 0,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.28)",
  },
  premiumVsText: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  premiumResultBlock: {
    alignItems: "center",
    marginTop: 13,
    paddingVertical: 5,
  },
  premiumWinnerTeam: {
    width: "92%",
    fontSize: 16,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1,
    textAlign: "center",
  },
  premiumResultLine: {
    width: "96%",
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 4,
    letterSpacing: 0.8,
  },
  minimalScoreGrid: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "center",
    width: "100%",
  },
  minimalTeamCard: {
    width: "40%",
    flexGrow: 0,
    flexShrink: 0,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  minimalTeamName: {
    width: "100%",
    fontSize: 11,
    includeFontPadding: false,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 5,
    textAlign: "center",
  },
  minimalScore: {
    width: "100%",
    fontSize: 21,
    includeFontPadding: false,
    fontWeight: "900",
    textAlign: "center",
  },
  minimalVsCircle: {
    width: "20%",
    height: 44,
    flexGrow: 0,
    flexShrink: 0,
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    alignSelf: "center",
  },
  minimalVs: {
    fontSize: 15,
    includeFontPadding: false,
    fontWeight: "900",
  },
  minimalWinnerArea: {
    alignItems: "center",
    marginTop: 11,
  },
  minimalWinnerPill: {
    maxWidth: "88%",
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 7,
  },
  minimalWinnerText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  minimalResultText: {
    width: "96%",
    fontSize: 20,
    includeFontPadding: false,
    lineHeight: 25,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 8,
  },
  pomCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 8,
    marginTop: 7,
  },
  stadiumPomCard: {
    paddingVertical: 6,
    paddingHorizontal: 9,
    marginTop: 5,
  },
  premiumPomCard: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    marginTop: 5,
  },
  minimalPomCard: {
    marginTop: 9,
    padding: 8,
  },
  pomLabel: {
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.5,
  },
  pomRow: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    gap: 5,
  },
  stadiumPomRow: {
    marginTop: 5,
    gap: 4,
  },
  playerAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "flex-end",
    flexShrink: 0,
  },
  playerAvatarCompact: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarHead: {
    width: 23,
    height: 23,
    borderRadius: 11.5,
    marginBottom: -1,
  },
  avatarHeadCompact: {
    width: 19,
    height: 19,
    borderRadius: 9.5,
  },
  avatarBody: {
    width: 42,
    height: 22,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  avatarBodyCompact: {
    width: 34,
    height: 17,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  pomInfo: {
    width: "100%",
    alignItems: "center",
    minWidth: 0,
  },
  pomName: {
    width: "100%",
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 0.2,
    textAlign: "center",
  },
  stadiumPomName: {
    fontSize: 15,
  },
  pomDetail: {
    fontSize: 18,
    fontWeight: "900",
    marginTop: 1,
    textAlign: "center",
  },
  stadiumPomDetail: {
    fontSize: 16,
  },
  pomSub: {
    width: "100%",
    fontSize: 9,
    fontWeight: "900",
    marginTop: 2,
    textAlign: "center",
  },
  stadiumPomSub: {
    fontSize: 9,
    marginTop: 1,
  },
  posterDate: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 40,
    fontSize: 10,
    includeFontPadding: false,
    fontWeight: "600",
    opacity: 0.7,
    textAlign: "center",
  },
  footerStrip: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 37,
    alignItems: "center",
    justifyContent: "center",
  },
  footerBrand: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  themePanel: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginTop: 14,
  },
  themePanelTitle: {
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 10,
  },
  themeCardsRow: {
    flexDirection: "row",
    gap: 10,
  },
  themeCard: {
    flex: 1,
    height: 92,
    borderWidth: 1.5,
    borderRadius: 14,
    overflow: "hidden",
  },
  themePreview: {
    flex: 1,
    width: "100%",
    justifyContent: "flex-start",
    alignItems: "stretch",
    overflow: "hidden",
  },
  themePreviewTopImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    width: "100%",
    height: 190,
  },
  themeCheck: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  themeCheckText: {
    fontSize: 16,
    fontWeight: "900",
  },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
    width: "100%",
  },
  saveButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: "900",
  },
  shareButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  shareButtonText: {
    fontSize: 15,
    fontWeight: "900",
  },
  emptyState: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center",
  },
  emptyMessage: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  primaryButton: {
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.72)",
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
    fontSize: 40,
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
