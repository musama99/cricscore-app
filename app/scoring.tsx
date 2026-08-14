import { getSavedMatches, saveMatch } from "@/utils/match-storage";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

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
type RetireReason = "Injury" | "Illness" | "Retired Hurt";

type NoticeModal = {
  title: string;
  message: string;
  icon?: string;
};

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
  isFreeHit?: boolean;
  grantsFreeHit?: boolean;
  freeHitDecision?: "pending" | "yes" | "no";
  label: string;
};

type MatchResult = {
  title: string;
  message: string;
};

type RetiredPlayer = {
  name: string;
  reason: RetireReason;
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
  retiredPlayers?: RetiredPlayer[];
  superOverRounds?: SuperOverRound[];
};

type SuperOverRound = {
  round: number;
  battingFirstTeam: string;
  firstInnings: InningsSnapshot;
  secondInnings: InningsSnapshot;
  result: string;
};
type SnapshotOverrides = {
  balls?: Ball[];
  striker?: string;
  nonStriker?: string;
  currentBowler?: string;
  retiredPlayers?: RetiredPlayer[];
};

type SaveMatchOverrides = {
  currentSnapshot?: InningsSnapshot;
  isMatchOver?: boolean;
  matchResult?: MatchResult | null;
  nextBatsmanNumber?: number;
  originalSecondInningsData?: InningsSnapshot | null;
  superOverRounds?: SuperOverRound[];
  superOverDecisionPending?: boolean;
};
const PLAYER_NAME_MIN = 2;
const PLAYER_NAME_MAX = 30;

const BOWLER_OVER_LIMITS: Record<number, number> = {
  20: 4,
  50: 10,
};

const getBowlerOverLimit = (overs: number) => BOWLER_OVER_LIMITS[overs];

const isValidPlayerName = (value: string) => {
  const text = value.trim();
  return text.length >= PLAYER_NAME_MIN && text.length <= PLAYER_NAME_MAX;
};

const isNoBallDelivery = (ball: Pick<Ball, "deliveryType">) =>
  ball.deliveryType === "noBall" || ball.deliveryType === "noBallWicket";

const getRestoredFreeHitState = (recordedBalls: Ball[]) => {
  let pending = false;

  recordedBalls.forEach((ball) => {
    const wasFreeHit = ball.isFreeHit === true || pending;

    if (wasFreeHit) {
      // An illegal free-hit delivery carries the free hit to the next ball.
      pending = !ball.isLegal;
    } else {
      pending = false;
    }

    if (ball.grantsFreeHit || ball.freeHitDecision === "yes") {
      pending = true;
    }
  });

  return pending;
};

const hasPendingFreeHitDecision = (recordedBalls: Ball[]) => {
  for (let index = recordedBalls.length - 1; index >= 0; index -= 1) {
    if (recordedBalls[index].freeHitDecision === "pending") {
      return true;
    }
  }

  return false;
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
            typeof item === "object" &&
            Number.isFinite(Number(item.round)) &&
            parseInningsSnapshot(item.firstInnings) &&
            parseInningsSnapshot(item.secondInnings),
          ),
        )
      : [];
  } catch {
    return [];
  }
};

export default function ScoringScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();

  const modalInsetsStyle = {
    paddingTop: Math.max(insets.top, 20),
    paddingBottom: Math.max(insets.bottom, 20),
  };

  const themed = useMemo(
    () =>
      StyleSheet.create({
        safeArea: {
          backgroundColor: colors.background,
        },
        container: {
          backgroundColor: colors.background,
        },
        headerBtn: {
          backgroundColor: colors.screen,
          borderColor: colors.border,
          borderWidth: 1,
        },
        homeText: {
          color: colors.text,
        },
        matchTeam: {
          color: colors.text,
        },
        statBox: {
          backgroundColor: colors.screen,
          borderColor: colors.border,
          borderWidth: 1,
        },
        statLabel: {
          color: colors.muted,
        },
        statValue: {
          color: colors.text,
        },
        chaseInfoText: {
          color: colors.text,
          backgroundColor: colors.screen,
          borderColor: colors.border,
        },
        tableCard: {
          backgroundColor: colors.screen,
          borderColor: colors.border,
          borderWidth: 1,
        },
        tableHeader: {
          borderColor: colors.border,
        },
        tableRow: {
          borderColor: colors.border,
        },
        headerText: {
          color: colors.muted,
        },
        cellName: {
          color: colors.text,
        },
        cell: {
          color: colors.text,
        },
        bowlerRow: {
          borderColor: colors.border,
        },
        bowlerName: {
          color: colors.text,
        },
        sectionTitle: {
          color: colors.muted,
        },
        emptyText: {
          color: colors.muted,
        },
        ballChip: {
          backgroundColor: isDark ? "#334155" : "#E2E8F0",
          borderColor: colors.border,
          borderWidth: 1,
        },
        deliveryButton: {
          backgroundColor: colors.screen,
          borderColor: colors.border,
        },
        deliveryButtonText: {
          color: colors.text,
        },
        deliveryButtonActive: {
          backgroundColor: colors.warning,
          borderColor: colors.warning,
        },
        deliveryButtonTextActive: {
          color: "#111827",
        },
        runButton: {
          backgroundColor: colors.screen,
          borderColor: colors.border,
        },
        runButtonText: {
          color: colors.text,
        },
        extrasSummaryRow: {
          backgroundColor: colors.screen,
          borderColor: colors.border,
        },
        extrasSummaryText: {
          color: colors.muted,
        },
        darkModalOverlay: {
          backgroundColor: isDark
            ? "rgba(2, 6, 23, 0.82)"
            : "rgba(15, 23, 42, 0.35)",
        },
        darkModalCard: {
          backgroundColor: colors.screen,
          borderColor: colors.border,
        },
        modalIconCircle: {
          backgroundColor: isDark ? "#1E293B" : "#F1F5F9",
          borderColor: colors.border,
        },
        darkModalTitle: {
          color: colors.text,
        },
        darkModalSubtitle: {
          color: colors.muted,
        },
        darkSecondaryButton: {
          backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
          borderColor: colors.border,
        },
        darkSecondaryButtonText: {
          color: colors.text,
        },
        breakSummaryCard: {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
        breakLabel: {
          color: colors.muted,
        },
        breakTeam: {
          color: colors.text,
        },
        breakOvers: {
          color: colors.muted,
        },
        darkOutlineFullButton: {
          borderColor: colors.primaryLight,
        },
        darkOutlineButtonText: {
          color: colors.primaryLight,
        },
        matchCompleteDarkText: {
          color: isDark ? "#DCFCE7" : "#14532D",
        },
        modalOverlay: {
          backgroundColor: isDark
            ? "rgba(15, 23, 42, 0.75)"
            : "rgba(15, 23, 42, 0.28)",
        },
        modalCard: {
          backgroundColor: colors.screen,
          borderColor: colors.border,
          borderWidth: 1,
        },
        modalTitle: {
          color: colors.text,
        },
        modalLabel: {
          color: colors.text,
        },
        modalInput: {
          backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
          borderColor: colors.border,
          color: colors.text,
        },

        readOnlyInput: {
          backgroundColor: isDark ? "#334155" : "#E2E8F0",
          color: colors.text,
        },
        choiceButton: {
          backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
          borderColor: colors.border,
        },
        choiceActive: {
          backgroundColor: colors.primary,
          borderColor: colors.primary,
        },
        choiceText: {
          color: colors.text,
        },
        choiceTextActive: {
          color: "#FFFFFF",
        },
        wicketOption: {
          backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
          borderColor: colors.border,
        },
        suggestionChip: {
          backgroundColor: isDark ? "#334155" : "#E2E8F0",
        },
        suggestionText: {
          color: colors.text,
        },
        winnerBanner: {
          backgroundColor: isDark ? "#14532D" : "#DCFCE7",
          borderColor: colors.primaryLight,
        },
        winnerBannerText: {
          color: isDark ? "#DCFCE7" : "#14532D",
        },
        timelineCard: {
          backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
          borderColor: isDark ? "#334155" : "#CBD5E1",
        },
        timelineTitle: {
          color: colors.text,
        },
        timelineTitleAccent: {
          color: colors.primary,
        },
        timelineSeeAll: {
          color: colors.text,
        },
        strongCell: {
          color: isDark ? "#FACC15" : "#111827",
        },
      }),
    [colors, isDark],
  );

  const params = useLocalSearchParams();
  const matchIdRef = useRef(
    String(params.matchId || params.resumeMatchId || `match_${Date.now()}`),
  );

  const matchId = matchIdRef.current;

  const matchName = String(params.matchName || "Match");
  const battingTeam = String(params.battingTeam || "Batting Team");
  const bowlingTeam = String(params.bowlingTeam || "Bowling Team");
  const totalOvers = Number(params.overs || 20);
  const totalWickets = Number(params.wickets || 10);
  const inningsNumber = Number(params.innings || 1);
  const target = params.target ? Number(params.target) : null;
  const isSuperOver = String(params.isSuperOver || "") === "true";
  const superOverRound = Math.max(1, Number(params.superOverRound || 1));

  const firstInningsData = useMemo(
    () => parseInningsSnapshot(params.firstInningsData),
    [params.firstInningsData],
  );

  const originalFirstInningsData = useMemo(
    () =>
      parseInningsSnapshot(params.originalFirstInningsData) || firstInningsData,
    [firstInningsData, params.originalFirstInningsData],
  );

  const originalSecondInningsFromParams = useMemo(
    () => parseInningsSnapshot(params.originalSecondInningsData),
    [params.originalSecondInningsData],
  );

  const superOverFirstInningsData = useMemo(
    () => parseInningsSnapshot(params.superOverFirstInningsData),
    [params.superOverFirstInningsData],
  );

  const initialSuperOverRounds = useMemo(
    () => parseSuperOverRounds(params.superOverRounds),
    [params.superOverRounds],
  );

  const activeFirstInningsData = isSuperOver
    ? superOverFirstInningsData
    : firstInningsData;

  const [balls, setBalls] = useState<Ball[]>([]);
  const [freeHitPending, setFreeHitPending] = useState(false);
  const [showFreeHitDecisionModal, setShowFreeHitDecisionModal] =
    useState(false);
  const [selectedType, setSelectedType] = useState<DeliveryType | null>(null);
  const [isMatchOver, setIsMatchOver] = useState(false);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [showMatchCompleteModal, setShowMatchCompleteModal] = useState(false);
  const [showEndInningsModal, setShowEndInningsModal] = useState(false);
  const [showInningsBreakModal, setShowInningsBreakModal] = useState(false);
  const [showEndMatchModal, setShowEndMatchModal] = useState(false);
  const [showSuperOverOfferModal, setShowSuperOverOfferModal] = useState(false);
  const [showSuperOverBatFirstModal, setShowSuperOverBatFirstModal] =
    useState(false);
  const [pendingCompletedSnapshot, setPendingCompletedSnapshot] =
    useState<InningsSnapshot | null>(null);
  const [originalSecondInningsData, setOriginalSecondInningsData] =
    useState<InningsSnapshot | null>(originalSecondInningsFromParams);
  const [superOverRounds, setSuperOverRounds] = useState<SuperOverRound[]>(
    initialSuperOverRounds,
  );
  const [superOverDecisionPending, setSuperOverDecisionPending] =
    useState(false);
  const [completedInningsSnapshot, setCompletedInningsSnapshot] =
    useState<InningsSnapshot | null>(null);
  const [isOpeningBreakScorecard, setIsOpeningBreakScorecard] = useState(false);
  const [noticeModal, setNoticeModal] = useState<NoticeModal | null>(null);
  const [showExitModal, setShowExitModal] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const showNotice = (title: string, message: string, icon = "ℹ️") => {
    setNoticeModal({ title, message, icon });
  };

  useEffect(() => {
    let isActive = true;

    const loadResumeMatch = async () => {
      if (!params.resumeMatchId) {
        return;
      }

      try {
        const savedMatches = await getSavedMatches();

        const savedMatch = savedMatches.find(
          (item) => item.id === String(params.resumeMatchId),
        );

        if (!isActive || !savedMatch?.data?.currentInningsData) {
          return;
        }

        const data = savedMatch.data;
        const innings = data.currentInningsData;
        const restoredBalls = innings.balls || [];
        const savedOriginalFirst =
          parseInningsSnapshot(data.originalFirstInningsData) ||
          parseInningsSnapshot(data.firstInningsData);
        const savedOriginalSecond =
          parseInningsSnapshot(data.originalSecondInningsData) ||
          parseInningsSnapshot(data.secondInningsData);
        const savedSuperOverFirst = parseInningsSnapshot(
          data.superOverFirstInningsData,
        );
        const savedRounds = parseSuperOverRounds(data.superOverRounds);

        if (data.isSuperOver && !isSuperOver) {
          router.replace({
            pathname: "/scoring",
            params: {
              resumeMatchId: savedMatch.id,
              matchId: savedMatch.id,
              matchName: data.matchName || savedMatch.matchName,
              battingTeam: innings.battingTeam,
              bowlingTeam: innings.bowlingTeam,
              overs: String(innings.totalOvers || 1),
              wickets: String(innings.totalWickets || 2),
              innings: String(innings.innings || data.inningsNumber || 1),
              target: innings.target ? String(innings.target) : "",
              isSuperOver: "true",
              superOverRound: String(data.superOverRound || 1),
              firstInningsData: savedOriginalFirst
                ? JSON.stringify(savedOriginalFirst)
                : "",
              originalFirstInningsData: savedOriginalFirst
                ? JSON.stringify(savedOriginalFirst)
                : "",
              originalSecondInningsData: savedOriginalSecond
                ? JSON.stringify(savedOriginalSecond)
                : "",
              superOverFirstInningsData: savedSuperOverFirst
                ? JSON.stringify(savedSuperOverFirst)
                : "",
              superOverRounds: JSON.stringify(savedRounds),
            },
          });
          return;
        }

        setOriginalSecondInningsData(savedOriginalSecond);
        setSuperOverRounds(savedRounds);
        setSuperOverDecisionPending(Boolean(data.superOverDecisionPending));

        if (data.superOverDecisionPending) {
          setPendingCompletedSnapshot(innings);
          setShowSuperOverOfferModal(true);
        }

        setBalls(restoredBalls);
        setFreeHitPending(getRestoredFreeHitState(restoredBalls));
        setShowFreeHitDecisionModal(hasPendingFreeHitDecision(restoredBalls));
        setStriker(innings.striker || "");
        setNonStriker(innings.nonStriker || "");
        setCurrentBowler(innings.currentBowler || "");
        setIsMatchOver(Boolean(data.isMatchOver));
        setMatchResult(data.matchResult || null);
        setRetiredPlayers(innings.retiredPlayers || []);

        const savedNextBatsmanNumber = Number(data.nextBatsmanNumber);

        const wicketCount = (innings.balls || []).filter(
          (ball: Ball) => ball.isWicket,
        ).length;

        const retiredCount = (innings.retiredPlayers || []).length;

        const fallbackNextBatsmanNumber = Math.max(
          3,
          3 + wicketCount + retiredCount,
        );

        setNextBatsmanNumber(
          Number.isFinite(savedNextBatsmanNumber) && savedNextBatsmanNumber >= 3
            ? savedNextBatsmanNumber
            : fallbackNextBatsmanNumber,
        );

        if (savedMatch.status === "innings_break") {
          setCompletedInningsSnapshot(innings);
          setShowInningsBreakModal(true);
        }

        setShowSetupModal(false);
      } catch (error) {
        console.warn("Unable to restore the saved match.", error);
      }
    };

    void loadResumeMatch();

    return () => {
      isActive = false;
    };
  }, [isSuperOver, params.resumeMatchId]);

  useFocusEffect(
    useCallback(() => {
      const backAction = () => {
        setShowExitModal(true);
        return true;
      };

      const backHandler = BackHandler.addEventListener(
        "hardwareBackPress",
        backAction,
      );

      return () => backHandler.remove();
    }, []),
  );

  const [striker, setStriker] = useState("");
  const [nonStriker, setNonStriker] = useState("");
  const [nextBatsmanNumber, setNextBatsmanNumber] = useState(3);
  const [currentBowler, setCurrentBowler] = useState("");

  const [showSetupModal, setShowSetupModal] = useState(true);
  const [setupBatsman1, setSetupBatsman1] = useState("");
  const [setupBatsman2, setSetupBatsman2] = useState("");
  const [setupStriker, setSetupStriker] = useState<"b1" | "b2">("b1");
  const [setupBowler, setSetupBowler] = useState("");

  const [bowlerInput, setBowlerInput] = useState("");
  const [showBowlerModal, setShowBowlerModal] = useState(false);

  const [showWicketModal, setShowWicketModal] = useState(false);
  const [pendingWicketRuns, setPendingWicketRuns] = useState(0);
  const [outPlayer, setOutPlayer] = useState<"striker" | "nonStriker">(
    "striker",
  );
  const [wicketType, setWicketType] = useState<WicketType>("bowled");
  const [wicketHelper, setWicketHelper] = useState("");
  const [newBatsmanName, setNewBatsmanName] = useState("");

  const [showRetireModal, setShowRetireModal] = useState(false);
  const [retirePlayer, setRetirePlayer] = useState<"striker" | "nonStriker">(
    "striker",
  );
  const [retireReason, setRetireReason] = useState<RetireReason>("Injury");
  const [retireNewBatsmanName, setRetireNewBatsmanName] = useState("");
  const [retiredPlayers, setRetiredPlayers] = useState<RetiredPlayer[]>([]);
  const setupModalScrollRef = useRef<ScrollView | null>(null);
  const bowlerModalScrollRef = useRef<ScrollView | null>(null);
  const wicketModalScrollRef = useRef<ScrollView | null>(null);
  const retireModalScrollRef = useRef<ScrollView | null>(null);

  const setupBatsman1InputRef = useRef<TextInput | null>(null);
  const setupBatsman2InputRef = useRef<TextInput | null>(null);
  const setupBowlerInputRef = useRef<TextInput | null>(null);
  const wicketHelperInputRef = useRef<TextInput | null>(null);
  const newBatterInputRef = useRef<TextInput | null>(null);

  const scrollModalInputIntoView = (
    scrollRef: { current: ScrollView | null },
    y: number,
  ) => {
    setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: Math.max(y - 24, 0),
        animated: true,
      });
    }, 140);
  };

  const totalRuns = useMemo(
    () => balls.reduce((sum, ball) => sum + ball.teamRuns, 0),
    [balls],
  );
  const totalWicketsDown = useMemo(
    () => balls.filter((ball) => ball.isWicket).length,
    [balls],
  );
  const legalBalls = useMemo(
    () => balls.filter((ball) => ball.isLegal).length,
    [balls],
  );
  const extras = useMemo(
    () => balls.reduce((sum, ball) => sum + ball.extraRuns, 0),
    [balls],
  );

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

        if (ball.deliveryType === "bye") {
          total.byes += ball.extraRuns;
        }

        if (ball.deliveryType === "legBye") {
          total.legByes += ball.extraRuns;
        }

        return total;
      },
      {
        wides: 0,
        noBalls: 0,
        byes: 0,
        legByes: 0,
      },
    );
  }, [balls]);

  const timelineBalls = useMemo(() => balls, [balls]);
  const timelineScrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    if (timelineBalls.length === 0) return;

    requestAnimationFrame(() => {
      timelineScrollRef.current?.scrollToEnd({ animated: true });
    });
  }, [timelineBalls.length]);

  const currentPartnership = useMemo(() => {
    const lastWicketIndex = balls.reduce(
      (lastIndex, ball, index) => (ball.isWicket ? index : lastIndex),
      -1,
    );

    const partnershipBalls = balls.slice(lastWicketIndex + 1);

    return partnershipBalls.reduce(
      (total, ball) => ({
        runs: total.runs + ball.teamRuns,
        balls: total.balls + (ball.isLegal ? 1 : 0),
      }),
      { runs: 0, balls: 0 },
    );
  }, [balls]);

  const bowlerHistory = useMemo(() => {
    return Array.from(
      new Set(balls.map((ball) => ball.bowler).filter(Boolean)),
    );
  }, [balls]);

  const oversDisplay = useMemo(() => {
    return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  }, [legalBalls]);

  const crr = useMemo(() => {
    if (legalBalls === 0) return "0.00";
    return ((totalRuns / legalBalls) * 6).toFixed(2);
  }, [totalRuns, legalBalls]);

  const chaseNeed = useMemo(() => {
    if (!target) return 0;
    return Math.max(target - totalRuns, 0);
  }, [target, totalRuns]);

  const chaseBallsLeft = useMemo(() => {
    return Math.max(totalOvers * 6 - legalBalls, 0);
  }, [totalOvers, legalBalls]);

  const remainingOversDisplay = useMemo(() => {
    return `${Math.floor(chaseBallsLeft / 6)}.${chaseBallsLeft % 6}`;
  }, [chaseBallsLeft]);

  const requiredRunRate = useMemo(() => {
    if (!target || chaseNeed === 0) return "0.00";
    if (chaseBallsLeft === 0) return "—";
    return ((chaseNeed / chaseBallsLeft) * 6).toFixed(2);
  }, [target, chaseNeed, chaseBallsLeft]);

  const batterStats = useMemo(() => {
    const stats: Record<
      string,
      { runs: number; balls: number; fours: number; sixes: number }
    > = {};

    balls.forEach((ball) => {
      if (!stats[ball.striker])
        stats[ball.striker] = { runs: 0, balls: 0, fours: 0, sixes: 0 };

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
    });

    if (striker && !stats[striker])
      stats[striker] = { runs: 0, balls: 0, fours: 0, sixes: 0 };
    if (nonStriker && !stats[nonStriker])
      stats[nonStriker] = { runs: 0, balls: 0, fours: 0, sixes: 0 };

    return stats;
  }, [balls, striker, nonStriker]);

  const bowlerStats = useMemo(() => {
    let runs = 0;
    let wickets = 0;
    let legal = 0;
    let maidens = 0;

    let overLegalBalls = 0;
    let overBowlerRuns = 0;

    balls.forEach((ball) => {
      if (ball.bowler !== currentBowler) return;

      const bowlerRunsThisBall =
        ball.deliveryType !== "bye" && ball.deliveryType !== "legBye"
          ? ball.teamRuns
          : 0;

      runs += bowlerRunsThisBall;
      overBowlerRuns += bowlerRunsThisBall;

      if (ball.isLegal) {
        legal += 1;
        overLegalBalls += 1;
      }

      if (ball.isWicket && ball.wicketType !== "runOut") wickets += 1;

      if (overLegalBalls === 6) {
        if (overBowlerRuns === 0) maidens += 1;
        overLegalBalls = 0;
        overBowlerRuns = 0;
      }
    });

    return {
      runs,
      wickets,
      maidens,
      overs: `${Math.floor(legal / 6)}.${legal % 6}`,
    };
  }, [balls, currentBowler]);

  const isTargetReached =
    inningsNumber === 2 && !!target && totalRuns >= target;
  const isInningsComplete =
    isMatchOver ||
    isTargetReached ||
    legalBalls >= totalOvers * 6 ||
    totalWicketsDown >= totalWickets;

  const requiresNextBowlerSelection = useMemo(() => {
    const lastRecordedBall = balls[balls.length - 1];

    if (
      !lastRecordedBall ||
      !lastRecordedBall.isLegal ||
      isMatchOver ||
      completedInningsSnapshot !== null ||
      legalBalls === 0 ||
      legalBalls % 6 !== 0 ||
      legalBalls >= totalOvers * 6 ||
      totalWicketsDown >= totalWickets ||
      isTargetReached
    ) {
      return false;
    }

    const previousOverBowler = lastRecordedBall.bowler.trim().toLowerCase();
    const activeBowler = currentBowler.trim().toLowerCase();

    return Boolean(previousOverBowler && previousOverBowler === activeBowler);
  }, [
    balls,
    completedInningsSnapshot,
    currentBowler,
    isMatchOver,
    isTargetReached,
    legalBalls,
    totalOvers,
    totalWickets,
    totalWicketsDown,
  ]);

  useEffect(() => {
    if (!requiresNextBowlerSelection || showSetupModal || isMatchOver) {
      return;
    }

    setBowlerInput("");
    setShowBowlerModal(true);
  }, [isMatchOver, requiresNextBowlerSelection, showSetupModal]);

  const getSecondInningsResultMessage = (
    score: number,
    wicketsDown: number,
  ) => {
    if (!target || !activeFirstInningsData) {
      return `${battingTeam} scored ${score}/${wicketsDown}`;
    }

    const firstInningsRuns = target - 1;

    if (isSuperOver) {
      if (score >= target) {
        return `${battingTeam} won the Super Over.`;
      }

      if (score === firstInningsRuns) {
        return "Super Over Tied.";
      }

      return `${bowlingTeam} won the Super Over.`;
    }

    if (score >= target) {
      const wicketsLeft = Math.max(totalWickets - wicketsDown, 0);
      return `${battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}.`;
    }

    if (score === firstInningsRuns) {
      return "Match Tied.";
    }

    const margin = firstInningsRuns - score;
    return `${bowlingTeam} won by ${margin} run${margin === 1 ? "" : "s"}.`;
  };

  const getMatchCompletedMessage = (message?: string) => {
    const result = (message || "").trim().replace(/\.$/, "");
    const emoji = result.toLowerCase().includes("tied") ? "🤝" : "🏆";
    return `Match Completed🎉\n\n${result} ${emoji}`;
  };

  const completeMatch = (
    finalBalls: Ball[],
    finalStriker: string,
    finalNonStriker: string,
  ) => {
    const finalSnapshot = createCurrentInningsSnapshot(inningsNumber, {
      balls: finalBalls,
      striker: finalStriker,
      nonStriker: finalNonStriker,
    });

    const resultMessage = getSecondInningsResultMessage(
      finalSnapshot.totalRuns,
      finalSnapshot.totalWicketsDown,
    );

    setShowBowlerModal(false);
    setShowFreeHitDecisionModal(false);
    setFreeHitPending(false);
    setSelectedType(null);
    setPendingCompletedSnapshot(finalSnapshot);

    if (!isSuperOver && resultMessage === "Match Tied.") {
      setOriginalSecondInningsData(finalSnapshot);
      setSuperOverDecisionPending(true);
      setShowSuperOverOfferModal(true);

      void saveCurrentMatch("in_progress", {
        currentSnapshot: finalSnapshot,
        isMatchOver: false,
        matchResult: null,
        originalSecondInningsData: finalSnapshot,
        superOverDecisionPending: true,
      }).catch((error) => {
        console.warn("Unable to save the tied match.", error);
      });

      return;
    }

    if (isSuperOver && activeFirstInningsData) {
      const completedRound: SuperOverRound = {
        round: superOverRound,
        battingFirstTeam: activeFirstInningsData.battingTeam,
        firstInnings: activeFirstInningsData,
        secondInnings: finalSnapshot,
        result: resultMessage,
      };
      const updatedRounds = [...superOverRounds, completedRound];

      setSuperOverRounds(updatedRounds);

      if (resultMessage === "Super Over Tied.") {
        setSuperOverDecisionPending(true);
        setShowSuperOverOfferModal(true);

        void saveCurrentMatch("in_progress", {
          currentSnapshot: finalSnapshot,
          isMatchOver: false,
          matchResult: null,
          originalSecondInningsData,
          superOverRounds: updatedRounds,
          superOverDecisionPending: true,
        }).catch((error) => {
          console.warn("Unable to save the tied Super Over.", error);
        });

        return;
      }

      const finalResult: MatchResult = {
        title: "Match Completed",
        message: resultMessage,
      };

      setSuperOverDecisionPending(false);
      setIsMatchOver(true);
      setMatchResult(finalResult);
      setShowMatchCompleteModal(true);

      void saveCurrentMatch("completed", {
        currentSnapshot: finalSnapshot,
        isMatchOver: true,
        matchResult: finalResult,
        originalSecondInningsData,
        superOverRounds: updatedRounds,
        superOverDecisionPending: false,
      }).catch((error) => {
        console.warn("Unable to save the completed Super Over.", error);
      });

      return;
    }

    const finalResult: MatchResult = {
      title: "Match Completed",
      message: resultMessage,
    };

    setOriginalSecondInningsData(finalSnapshot);
    setSuperOverDecisionPending(false);
    setIsMatchOver(true);
    setMatchResult(finalResult);
    setShowMatchCompleteModal(true);

    void saveCurrentMatch("completed", {
      currentSnapshot: finalSnapshot,
      isMatchOver: true,
      matchResult: finalResult,
      originalSecondInningsData: finalSnapshot,
      superOverDecisionPending: false,
    }).catch((error) => {
      console.warn("Unable to save the completed match.", error);
    });
  };

  const deliveryOptions: { label: string; value: DeliveryType }[] = [
    { label: "Wide", value: "wide" },
    { label: "No Ball", value: "noBall" },
    { label: "Bye", value: "bye" },
    { label: "Leg Bye", value: "legBye" },
    { label: "Wicket", value: "wicket" },
    { label: "Wide + Wicket", value: "wideWicket" },
    { label: "No Ball + Wicket", value: "noBallWicket" },
  ];

  const wicketOptions: { label: string; value: WicketType }[] = [
    { label: "Bowled", value: "bowled" },
    { label: "Caught", value: "caught" },
    { label: "Stumped", value: "stumped" },
    { label: "Run Out", value: "runOut" },
    { label: "LBW", value: "lbw" },
    { label: "Hit Wicket", value: "hitWicket" },
  ];

  const retireOptions: RetireReason[] = ["Injury", "Illness", "Retired Hurt"];

  const isBowlerDismissal = (type: WicketType) =>
    type === "bowled" || type === "lbw" || type === "hitWicket";

  const isManualHelperRequired = (type: WicketType) =>
    type === "caught" || type === "stumped" || type === "runOut";

  const isOnlyStrikerDismissal = (type: WicketType) =>
    type === "bowled" ||
    type === "lbw" ||
    type === "hitWicket" ||
    type === "caught" ||
    type === "stumped";

  const wicketHelperLabel = isBowlerDismissal(wicketType)
    ? "Bowler"
    : wicketType === "stumped"
      ? "Wicket Keeper"
      : wicketType === "caught"
        ? "Fielder"
        : "Helper / Fielder";

  const wicketHelperPlaceholder = isBowlerDismissal(wicketType)
    ? currentBowler || "Bowler name"
    : wicketType === "stumped"
      ? "Wicket keeper name"
      : wicketType === "caught"
        ? "Fielder name"
        : "Helper / fielder name";

  const startScoring = () => {
    if (!isValidPlayerName(setupBatsman1)) {
      showNotice(
        "Invalid Name",
        "Batsman 1 name must be between 2 and 30 characters.",
        "⚠️",
      );
      return;
    }

    if (!isValidPlayerName(setupBatsman2)) {
      showNotice(
        "Invalid Name",
        "Batsman 2 name must be between 2 and 30 characters.",
        "⚠️",
      );
      return;
    }

    if (!isValidPlayerName(setupBowler)) {
      showNotice(
        "Invalid Name",
        "Opening bowler name must be between 2 and 30 characters.",
        "⚠️",
      );
      return;
    }

    const b1 = setupBatsman1.trim();
    const b2 = setupBatsman2.trim();
    const bowler = setupBowler.trim();

    if (b1.toLowerCase() === b2.toLowerCase()) {
      showNotice("Invalid Batsmen", "Opening batsmen must be different.", "⚠️");
      return;
    }

    if (
      bowler.toLowerCase() === b1.toLowerCase() ||
      bowler.toLowerCase() === b2.toLowerCase()
    ) {
      showNotice(
        "Invalid Bowler",
        "Opening bowler cannot be one of the opening batsmen.",
        "⚠️",
      );
      return;
    }

    if (setupStriker === "b1") {
      setStriker(b1);
      setNonStriker(b2);
    } else {
      setStriker(b2);
      setNonStriker(b1);
    }

    setCurrentBowler(bowler);
    setShowSetupModal(false);
  };

  const switchStrike = () => {
    const oldStriker = striker;
    setStriker(nonStriker);
    setNonStriker(oldStriker);
  };

  const calculateBaseBall = (
    runs: number,
    wicketData?: { dismissedPlayer: string; type: WicketType; helper: string },
  ): Ball => {
    let teamRuns = runs;
    let batterRuns = runs;
    let extraRuns = 0;
    let isLegal = true;
    let isWicket = false;
    let label = String(runs);

    if (selectedType === "wide") {
      teamRuns = runs + 1;
      batterRuns = 0;
      extraRuns = runs + 1;
      isLegal = false;
      label = runs === 0 ? "Wd" : `Wd+${runs}`;
    }

    if (selectedType === "wideWicket") {
      teamRuns = runs + 1;
      batterRuns = 0;
      extraRuns = runs + 1;
      isLegal = false;
      isWicket = true;
      label = runs === 0 ? "Wd+W" : `Wd+${runs}+W`;
    }

    if (selectedType === "noBall") {
      teamRuns = runs + 1;
      batterRuns = runs;
      extraRuns = 1;
      isLegal = false;
      label = runs === 0 ? "Nb" : `Nb+${runs}`;
    }

    if (selectedType === "noBallWicket") {
      teamRuns = runs + 1;
      batterRuns = runs;
      extraRuns = 1;
      isLegal = false;
      isWicket = true;
      label = runs === 0 ? "Nb+W" : `Nb+${runs}+W`;
    }

    if (selectedType === "bye") {
      teamRuns = runs;
      batterRuns = 0;
      extraRuns = runs;
      isLegal = true;
      label = runs === 0 ? "B" : `B${runs}`;
    }

    if (selectedType === "legBye") {
      teamRuns = runs;
      batterRuns = 0;
      extraRuns = runs;
      isLegal = true;
      label = runs === 0 ? "Lb" : `Lb${runs}`;
    }

    if (selectedType === "wicket") {
      teamRuns = runs;
      batterRuns = runs;
      extraRuns = 0;
      isLegal = true;
      isWicket = true;
      label = runs === 0 ? "W" : `W+${runs}`;
    }

    return {
      deliveryType: selectedType,
      selectedRuns: runs,
      teamRuns,
      batterRuns,
      extraRuns,
      isLegal,
      isWicket,
      striker,
      nonStriker,
      bowler: currentBowler,
      prevStriker: striker,
      prevNonStriker: nonStriker,
      prevBowler: currentBowler,
      nextStriker: striker,
      nextNonStriker: nonStriker,
      dismissedPlayer: wicketData?.dismissedPlayer,
      wicketType: wicketData?.type,
      wicketHelper: wicketData?.helper,
      isFreeHit: freeHitPending,
      label,
    };
  };

  const shouldChangeStrike = (ball: Ball, nextLegalBalls: number) => {
    const oddRuns = ball.selectedRuns % 2 === 1;
    const overCompleted =
      ball.isLegal && nextLegalBalls > 0 && nextLegalBalls % 6 === 0;

    if (oddRuns && !overCompleted) return true;
    if (!oddRuns && overCompleted) return true;

    return false;
  };

  const commitBall = (baseBall: Ball, replacementBatsman?: string) => {
    const wasFreeHit = freeHitPending;
    const nextLegalBalls = legalBalls + (baseBall.isLegal ? 1 : 0);
    const nextWickets = totalWicketsDown + (baseBall.isWicket ? 1 : 0);

    let nextStriker = striker;
    let nextNonStriker = nonStriker;

    if (shouldChangeStrike(baseBall, nextLegalBalls)) {
      nextStriker = nonStriker;
      nextNonStriker = striker;
    }

    if (baseBall.isWicket && replacementBatsman && baseBall.dismissedPlayer) {
      if (baseBall.dismissedPlayer === nextStriker)
        nextStriker = replacementBatsman;
      else if (baseBall.dismissedPlayer === nextNonStriker)
        nextNonStriker = replacementBatsman;
    }

    const provisionalBall: Ball = {
      ...baseBall,
      isFreeHit: wasFreeHit,
      nextStriker,
      nextNonStriker,
    };

    const nextTotalRuns = totalRuns + provisionalBall.teamRuns;
    const secondInningsTargetReached =
      inningsNumber === 2 && !!target && nextTotalRuns >= target;
    const secondInningsFinishedWithoutChase =
      inningsNumber === 2 &&
      !!target &&
      !secondInningsTargetReached &&
      (nextLegalBalls >= totalOvers * 6 || nextWickets >= totalWickets);
    const shouldEndMatch =
      secondInningsTargetReached || secondInningsFinishedWithoutChase;
    const shouldEndSuperOverFirstInnings =
      isSuperOver &&
      inningsNumber === 1 &&
      (nextLegalBalls >= totalOvers * 6 || nextWickets >= totalWickets);

    const inningsStillOpenAfterBall =
      nextLegalBalls < totalOvers * 6 && nextWickets < totalWickets;

    const shouldAskForFreeHit =
      !wasFreeHit &&
      isNoBallDelivery(provisionalBall) &&
      !shouldEndMatch &&
      inningsStillOpenAfterBall;

    const finalBall: Ball = {
      ...provisionalBall,
      freeHitDecision: shouldAskForFreeHit ? "pending" : undefined,
    };

    const nextBalls = [...balls, finalBall];

    setBalls(nextBalls);
    setStriker(nextStriker);
    setNonStriker(nextNonStriker);

    if (shouldEndMatch) {
      setFreeHitPending(false);
      setShowFreeHitDecisionModal(false);
      completeMatch(nextBalls, nextStriker, nextNonStriker);
      return;
    }

    if (shouldEndSuperOverFirstInnings) {
      const firstSnapshot = createCurrentInningsSnapshot(1, {
        balls: nextBalls,
        striker: nextStriker,
        nonStriker: nextNonStriker,
      });
      const completedSnapshot = {
        ...firstSnapshot,
        target: firstSnapshot.totalRuns + 1,
      };

      setFreeHitPending(false);
      setShowFreeHitDecisionModal(false);
      setCompletedInningsSnapshot(completedSnapshot);
      setShowInningsBreakModal(true);

      void saveCurrentMatch("innings_break", {
        currentSnapshot: completedSnapshot,
      }).catch((error) => {
        console.warn("Unable to save the Super Over innings break.", error);
      });

      return;
    }

    // A Wide or No ball delivered during a free hit keeps the next ball free.
    setFreeHitPending(wasFreeHit ? !finalBall.isLegal : false);

    if (shouldAskForFreeHit) {
      setShowFreeHitDecisionModal(true);
    }

    const overCompleted =
      finalBall.isLegal && nextLegalBalls > 0 && nextLegalBalls % 6 === 0;
    const matchStillRunning =
      nextLegalBalls < totalOvers * 6 && nextWickets < totalWickets;

    if (overCompleted && matchStillRunning) {
      setBowlerInput("");
      setShowBowlerModal(true);
    }

    setSelectedType(null);
  };

  const isRunOptionDisabled = (runs: number) => {
    const isWicketEvent =
      selectedType === "wicket" ||
      selectedType === "wideWicket" ||
      selectedType === "noBallWicket";

    if (isWicketEvent && runs > 3) {
      return true;
    }

    const isLimitedExtra =
      selectedType === "wide" ||
      selectedType === "bye" ||
      selectedType === "legBye";

    return isLimitedExtra && runs > 4;
  };

  const resolveFreeHitDecision = (enabled: boolean) => {
    setBalls((previousBalls) => {
      let pendingIndex = -1;

      for (let index = previousBalls.length - 1; index >= 0; index -= 1) {
        if (previousBalls[index].freeHitDecision === "pending") {
          pendingIndex = index;
          break;
        }
      }

      if (pendingIndex < 0) {
        return previousBalls;
      }

      return previousBalls.map((ball, index) =>
        index === pendingIndex
          ? {
              ...ball,
              grantsFreeHit: enabled,
              freeHitDecision: enabled ? "yes" : "no",
            }
          : ball,
      );
    });

    setFreeHitPending(enabled);
    setShowFreeHitDecisionModal(false);
  };

  const addBall = (runs: number) => {
    if (requiresNextBowlerSelection || showBowlerModal) {
      setBowlerInput("");
      setShowBowlerModal(true);
      return;
    }

    if (inningsNumber === 1 && completedInningsSnapshot !== null) {
      setShowInningsBreakModal(true);
      return;
    }

    if (isRunOptionDisabled(runs)) {
      const message =
        selectedType === "wicket" ||
        selectedType === "wideWicket" ||
        selectedType === "noBallWicket"
          ? "Wicket events can only record 0, 1, 2 or 3 completed runs."
          : "Wide, Bye and Leg Bye entries can only record up to 4 runs.";

      showNotice("Run Not Allowed", message, "⚠️");
      return;
    }

    if (isInningsComplete) {
      if (inningsNumber === 2) {
        showNotice(
          "Match Complete",
          "No more deliveries can be recorded.",
          "🏆",
        );
      } else {
        showNotice(
          "Innings Complete",
          "No more deliveries can be recorded. Please tap End Innings to continue.",
          "🏏",
        );
      }
      return;
    }

    if (
      selectedType === "wicket" ||
      selectedType === "wideWicket" ||
      selectedType === "noBallWicket"
    ) {
      setPendingWicketRuns(runs);
      const defaultWicketType: WicketType = freeHitPending
        ? "runOut"
        : selectedType === "wideWicket"
          ? runs > 0
            ? "runOut"
            : "stumped"
          : selectedType === "noBallWicket"
            ? "runOut"
            : runs > 0
              ? "runOut"
              : "bowled";

      setWicketType(defaultWicketType);
      setOutPlayer("striker");
      setWicketHelper(currentBowler);
      setNewBatsmanName("");
      setShowWicketModal(true);
      return;
    }

    commitBall(calculateBaseBall(runs));
  };

  const hasBatsmanAlreadyPlayed = (name: string) => {
    const playerName = name.trim().toLowerCase();

    if (!playerName) return false;

    if (striker.trim().toLowerCase() === playerName) return true;
    if (nonStriker.trim().toLowerCase() === playerName) return true;

    const retiredPlayer = retiredPlayers.find(
      (item) => item.name.trim().toLowerCase() === playerName,
    );

    if (retiredPlayer) return false;

    return balls.some(
      (ball) =>
        ball.striker.trim().toLowerCase() === playerName ||
        ball.nonStriker.trim().toLowerCase() === playerName ||
        ball.dismissedPlayer?.trim().toLowerCase() === playerName,
    );
  };

  const confirmWicket = () => {
    if (freeHitPending && wicketType !== "runOut") {
      showNotice(
        "Free Hit",
        "Only a Run Out can be recorded from the available dismissal types on a free hit.",
        "🔥",
      );
      return;
    }

    if (totalWicketsDown >= totalWickets) {
      setShowWicketModal(false);
      showNotice(
        "Innings Complete",
        "All wickets have fallen. Please tap End Innings to continue.",
        "🏏",
      );
      return;
    }

    if (isBowlerDismissal(wicketType)) {
      setWicketHelper(currentBowler);
    }

    if (
      isManualHelperRequired(wicketType) &&
      !isValidPlayerName(wicketHelper)
    ) {
      showNotice(
        "Helper Required",
        `Please enter the ${wicketHelperLabel.toLowerCase()} name for this wicket so the dismissal can be shown correctly in the scorecard.`,
        "⚠️",
      );
      return;
    }

    if (wicketHelper.trim().length > PLAYER_NAME_MAX) {
      showNotice(
        "Invalid Name",
        `${wicketHelperLabel} name cannot exceed 30 characters.`,
        "⚠️",
      );
      return;
    }

    const enteredNewBatsmanName = newBatsmanName.trim();

    if (totalWicketsDown + 1 < totalWickets) {
      if (!enteredNewBatsmanName) {
        showNotice("Name Required", "Please enter the new batter name.", "⚠️");
        return;
      }

      if (!isValidPlayerName(enteredNewBatsmanName)) {
        showNotice(
          "Invalid Name",
          "New batter name must be between 2 and 30 characters.",
          "⚠️",
        );
        return;
      }
    }

    const dismissedPlayer = outPlayer === "striker" ? striker : nonStriker;

    const helperForDismissal = isBowlerDismissal(wicketType)
      ? currentBowler
      : wicketHelper.trim();

    const baseBall = calculateBaseBall(pendingWicketRuns, {
      dismissedPlayer,
      type: wicketType,
      helper: helperForDismissal,
    });

    const isAllOut = totalWicketsDown + 1 >= totalWickets;
    const replacement = isAllOut ? undefined : enteredNewBatsmanName;

    if (
      replacement &&
      replacement.toLowerCase() === dismissedPlayer.trim().toLowerCase()
    ) {
      showNotice(
        "Invalid Batsman",
        "New batsman cannot be same as dismissed batsman.",
        "⚠️",
      );
      return;
    }

    if (
      replacement &&
      replacement.toLowerCase() ===
        (outPlayer === "striker"
          ? nonStriker.trim().toLowerCase()
          : striker.trim().toLowerCase())
    ) {
      showNotice(
        "Invalid Batsman",
        "New batsman cannot be same as the other current batsman.",
        "⚠️",
      );
      return;
    }

    if (replacement && hasBatsmanAlreadyPlayed(replacement)) {
      showNotice(
        "Invalid Batsman",
        "This batsman has already played in this match.",
        "⚠️",
      );
      return;
    }

    if (replacement) {
      setRetiredPlayers((prev) =>
        prev.filter(
          (item) =>
            item.name.trim().toLowerCase() !== replacement.trim().toLowerCase(),
        ),
      );
    }

    commitBall(baseBall, replacement);

    if (!isAllOut) {
      setNextBatsmanNumber((prev) => prev + 1);
    }

    setShowWicketModal(false);
  };

  const undoLastBall = () => {
    if (isMatchOver) {
      setShowMatchCompleteModal(true);
      return;
    }

    if (balls.length === 0) {
      showNotice("Nothing to undo", "No ball has been recorded yet.", "↩️");
      return;
    }

    const lastBall = balls[balls.length - 1];
    const remainingBalls = balls.slice(0, -1);

    setBalls(remainingBalls);
    setFreeHitPending(getRestoredFreeHitState(remainingBalls));
    setShowFreeHitDecisionModal(false);
    setStriker(lastBall.prevStriker);
    setNonStriker(lastBall.prevNonStriker);
    setCurrentBowler(lastBall.prevBowler);
    setSelectedType(null);
    setShowBowlerModal(false);
    setShowWicketModal(false);
  };

  const confirmBowler = () => {
    if (!isValidPlayerName(bowlerInput)) {
      showNotice(
        "Invalid Bowler",
        "Bowler name must be between 2 and 30 characters.",
        "⚠️",
      );
      return;
    }

    const bowlerName = bowlerInput.trim();

    if (bowlerName.toLowerCase() === currentBowler.trim().toLowerCase()) {
      showNotice(
        "Invalid Bowler",
        "Same bowler cannot bowl two consecutive overs.",
        "⚠️",
      );
      return;
    }

    if (
      bowlerName.toLowerCase() === striker.trim().toLowerCase() ||
      bowlerName.toLowerCase() === nonStriker.trim().toLowerCase()
    ) {
      showNotice(
        "Invalid Bowler",
        "Bowler cannot be one of the current batsmen.",
        "⚠️",
      );
      return;
    }

    const bowlerOverLimit = getBowlerOverLimit(totalOvers);

    if (bowlerOverLimit) {
      const bowlerLegalBalls = balls.filter(
        (ball) =>
          ball.isLegal &&
          ball.bowler.trim().toLowerCase() === bowlerName.toLowerCase(),
      ).length;

      if (bowlerLegalBalls >= bowlerOverLimit * 6) {
        showNotice(
          "Bowling Limit Reached",
          `${bowlerName} has already bowled the maximum ${bowlerOverLimit} overs allowed in a ${totalOvers}-over match.`,
          "⚠️",
        );
        return;
      }
    }

    setCurrentBowler(bowlerName);
    setShowBowlerModal(false);
  };

  const openRetireModal = () => {
    setRetirePlayer("striker");
    setRetireReason("Injury");
    setRetireNewBatsmanName("");
    setShowRetireModal(true);
  };

  const confirmRetire = () => {
    if (!retireNewBatsmanName.trim()) {
      showNotice("Name Required", "Please enter the new batsman name.", "⚠️");
      return;
    }

    if (!isValidPlayerName(retireNewBatsmanName)) {
      showNotice(
        "Invalid Name",
        "New batsman name must be between 2 and 30 characters.",
        "⚠️",
      );
      return;
    }

    const retiredBatsman = retirePlayer === "striker" ? striker : nonStriker;
    const otherBatsman = retirePlayer === "striker" ? nonStriker : striker;
    const replacement = retireNewBatsmanName.trim();
    const retiredBatsmanKey = retiredBatsman.trim().toLowerCase();
    const replacementKey = replacement.trim().toLowerCase();

    if (hasBatsmanAlreadyPlayed(replacement)) {
      showNotice(
        "Invalid Batsman",
        "This batsman has already played in this innings.",
        "⚠️",
      );
      return;
    }

    if (replacement.toLowerCase() === retiredBatsman.trim().toLowerCase()) {
      showNotice(
        "Invalid Batsman",
        "New batsman cannot be same as retired batsman.",
        "⚠️",
      );
      return;
    }

    if (replacement.toLowerCase() === otherBatsman.trim().toLowerCase()) {
      showNotice(
        "Invalid Batsman",
        "New batsman cannot be same as the other current batsman.",
        "⚠️",
      );
      return;
    }

    setRetiredPlayers((prev) => {
      const withoutReturningPlayer = prev.filter(
        (item) => item.name.trim().toLowerCase() !== replacementKey,
      );

      const alreadyStored = withoutReturningPlayer.some(
        (item) => item.name.trim().toLowerCase() === retiredBatsmanKey,
      );

      if (alreadyStored) return withoutReturningPlayer;

      return [
        ...withoutReturningPlayer,
        {
          name: retiredBatsman,
          reason: retireReason,
        },
      ];
    });

    if (retirePlayer === "striker") {
      setStriker(replacement);
    } else {
      setNonStriker(replacement);
    }

    setNextBatsmanNumber((prev) => prev + 1);
    setShowRetireModal(false);
  };

  const isWicketTypeDisabled = (type: WicketType) => {
    if (freeHitPending) {
      return type !== "runOut";
    }

    if (selectedType === "wideWicket") {
      if (pendingWicketRuns > 0) {
        return type !== "runOut";
      }

      return type !== "stumped" && type !== "runOut";
    }

    if (selectedType === "noBallWicket") {
      return type !== "runOut";
    }

    if (pendingWicketRuns > 0 && type !== "runOut") {
      return true;
    }

    return false;
  };

  const createCurrentInningsSnapshot = useCallback(
    (
      inningsValue = inningsNumber,
      overrides: SnapshotOverrides = {},
    ): InningsSnapshot => {
      const snapshotBalls = overrides.balls ?? balls;

      const snapshotTotalRuns = snapshotBalls.reduce(
        (sum, ball) => sum + ball.teamRuns,
        0,
      );

      const snapshotWickets = snapshotBalls.filter(
        (ball) => ball.isWicket,
      ).length;

      const snapshotLegalBalls = snapshotBalls.filter(
        (ball) => ball.isLegal,
      ).length;

      const snapshotExtras = snapshotBalls.reduce(
        (sum, ball) => sum + ball.extraRuns,
        0,
      );

      const snapshotOversDisplay =
        `${Math.floor(snapshotLegalBalls / 6)}.` + `${snapshotLegalBalls % 6}`;

      const snapshotCrr =
        snapshotLegalBalls === 0
          ? "0.00"
          : ((snapshotTotalRuns / snapshotLegalBalls) * 6).toFixed(2);

      return {
        innings: inningsValue,
        matchName,
        battingTeam,
        bowlingTeam,
        totalRuns: snapshotTotalRuns,
        totalWicketsDown: snapshotWickets,
        oversDisplay: snapshotOversDisplay,
        crr: snapshotCrr,
        extras: snapshotExtras,
        totalOvers,
        totalWickets,
        striker: overrides.striker ?? striker,
        nonStriker: overrides.nonStriker ?? nonStriker,
        currentBowler: overrides.currentBowler ?? currentBowler,
        balls: snapshotBalls,
        retiredPlayers: overrides.retiredPlayers ?? retiredPlayers,
        target:
          inningsValue === 1 ? snapshotTotalRuns + 1 : (target ?? undefined),
      };
    },
    [
      inningsNumber,
      matchName,
      battingTeam,
      bowlingTeam,
      totalOvers,
      totalWickets,
      balls,
      striker,
      nonStriker,
      currentBowler,
      retiredPlayers,
      target,
    ],
  );

  const startSecondInnings = (snapshot?: InningsSnapshot) => {
    const firstSnapshot = snapshot || createCurrentInningsSnapshot(1);
    const secondInningsTarget =
      firstSnapshot.target || firstSnapshot.totalRuns + 1;

    if (isSuperOver) {
      router.replace({
        pathname: "/scoring",
        params: {
          matchId,
          matchName: firstSnapshot.matchName,
          battingTeam: firstSnapshot.bowlingTeam,
          bowlingTeam: firstSnapshot.battingTeam,
          overs: "1",
          wickets: "2",
          innings: "2",
          target: String(secondInningsTarget),
          isSuperOver: "true",
          superOverRound: String(superOverRound),
          firstInningsData: originalFirstInningsData
            ? JSON.stringify(originalFirstInningsData)
            : "",
          originalFirstInningsData: originalFirstInningsData
            ? JSON.stringify(originalFirstInningsData)
            : "",
          originalSecondInningsData: originalSecondInningsData
            ? JSON.stringify(originalSecondInningsData)
            : "",
          superOverFirstInningsData: JSON.stringify({
            ...firstSnapshot,
            target: secondInningsTarget,
          }),
          superOverRounds: JSON.stringify(superOverRounds),
        },
      });
      return;
    }

    router.replace({
      pathname: "/scoring",
      params: {
        matchId,
        matchName: firstSnapshot.matchName,
        battingTeam: firstSnapshot.bowlingTeam,
        bowlingTeam: firstSnapshot.battingTeam,
        overs: String(firstSnapshot.totalOvers),
        wickets: String(firstSnapshot.totalWickets),
        innings: "2",
        target: String(secondInningsTarget),
        firstInningsData: JSON.stringify({
          ...firstSnapshot,
          target: secondInningsTarget,
        }),
      },
    });
  };

  const viewInningsBreakScorecard = (snapshot: InningsSnapshot) => {
    const secondInningsTarget = snapshot.target || snapshot.totalRuns + 1;

    router.push({
      pathname: "/scorecard",
      params: {
        matchId,
        matchName,
        battingTeam,
        bowlingTeam,
        totalRuns: String(snapshot.totalRuns),
        totalWicketsDown: String(snapshot.totalWicketsDown),
        oversDisplay: snapshot.oversDisplay,
        crr: snapshot.crr,
        extras: String(snapshot.extras),
        totalOvers: String(totalOvers),
        totalWickets: String(totalWickets),
        striker: snapshot.striker,
        nonStriker: snapshot.nonStriker,
        currentBowler: snapshot.currentBowler,
        balls: JSON.stringify(snapshot.balls),
        retiredPlayers: JSON.stringify(snapshot.retiredPlayers || []),
        innings: "1",
        target: String(secondInningsTarget),
        firstInningsData: JSON.stringify({
          ...snapshot,
          target: secondInningsTarget,
        }),
        canStartSecondInnings: "true",
        isSuperOver: isSuperOver ? "true" : "",
        superOverRound: isSuperOver ? String(superOverRound) : "",
        originalFirstInningsData: originalFirstInningsData
          ? JSON.stringify(originalFirstInningsData)
          : "",
        originalSecondInningsData: originalSecondInningsData
          ? JSON.stringify(originalSecondInningsData)
          : "",
        superOverFirstInningsData: isSuperOver ? JSON.stringify(snapshot) : "",
        superOverRounds: JSON.stringify(superOverRounds),
      },
    });
  };

  const confirmEndFirstInnings = () => {
    const firstSnapshot = createCurrentInningsSnapshot(1);
    const secondInningsTarget = firstSnapshot.totalRuns + 1;
    const completedSnapshot = {
      ...firstSnapshot,
      target: secondInningsTarget,
    };

    setCompletedInningsSnapshot(completedSnapshot);

    setShowEndInningsModal(false);
    setShowInningsBreakModal(true);

    void saveCurrentMatch("innings_break", {
      currentSnapshot: completedSnapshot,
    }).catch((error) => {
      console.warn("Unable to save the innings break.", error);
    });
  };

  const handleStartSecondInnings = () => {
    const snapshot = completedInningsSnapshot || {
      ...createCurrentInningsSnapshot(1),
      target: totalRuns + 1,
    };

    setShowInningsBreakModal(false);
    startSecondInnings(snapshot);
  };

  const handleBreakScorecard = async () => {
    if (isOpeningBreakScorecard) {
      return;
    }

    const snapshot = completedInningsSnapshot || {
      ...createCurrentInningsSnapshot(1),
      target: totalRuns + 1,
    };

    setIsOpeningBreakScorecard(true);

    try {
      await saveCurrentMatch("innings_break", {
        currentSnapshot: snapshot,
      });

      setShowInningsBreakModal(false);
      viewInningsBreakScorecard(snapshot);
    } catch (error) {
      console.warn(
        "Unable to save innings break before opening scorecard.",
        error,
      );

      showNotice(
        "Save Failed",
        "The innings could not be saved. Please try opening the scorecard again.",
        "⚠️",
      );
    } finally {
      setIsOpeningBreakScorecard(false);
    }
  };

  const confirmEndMatch = () => {
    setShowEndMatchModal(false);
    completeMatch(balls, striker, nonStriker);
  };

  const finishTiedMatchWithoutAnotherSuperOver = () => {
    const roundsPlayed = superOverRounds.length;
    const finalMessage =
      roundsPlayed > 0
        ? `Match tied after ${roundsPlayed} Super Over${roundsPlayed === 1 ? "" : "s"}.`
        : "Match Tied.";
    const finalResult: MatchResult = {
      title: "Match Completed",
      message: finalMessage,
    };
    const finalSnapshot =
      pendingCompletedSnapshot || createCurrentInningsSnapshot(inningsNumber);

    setShowSuperOverOfferModal(false);
    setSuperOverDecisionPending(false);
    setIsMatchOver(true);
    setMatchResult(finalResult);
    setShowMatchCompleteModal(true);

    void saveCurrentMatch("completed", {
      currentSnapshot: finalSnapshot,
      isMatchOver: true,
      matchResult: finalResult,
      originalSecondInningsData:
        originalSecondInningsData || (!isSuperOver ? finalSnapshot : null),
      superOverRounds,
      superOverDecisionPending: false,
    }).catch((error) => {
      console.warn("Unable to save the tied match.", error);
    });
  };

  const askWhoBatsFirstInSuperOver = () => {
    setShowSuperOverOfferModal(false);
    setShowSuperOverBatFirstModal(true);
  };

  const startSuperOverWithTeam = (battingFirst: string) => {
    const originalFirst = originalFirstInningsData || firstInningsData;
    const originalSecond =
      originalSecondInningsData ||
      (!isSuperOver ? pendingCompletedSnapshot : null);

    if (!originalFirst || !originalSecond) {
      setShowSuperOverBatFirstModal(false);
      showNotice(
        "Super Over Unavailable",
        "The completed match innings could not be prepared for a Super Over.",
        "⚠️",
      );
      return;
    }

    const firstTeam = originalFirst.battingTeam;
    const secondTeam = originalFirst.bowlingTeam;
    const bowlingFirst = battingFirst === firstTeam ? secondTeam : firstTeam;
    const nextRound = superOverRounds.length + 1;

    setShowSuperOverBatFirstModal(false);
    setSuperOverDecisionPending(false);

    router.replace({
      pathname: "/scoring",
      params: {
        matchId,
        matchName,
        battingTeam: battingFirst,
        bowlingTeam: bowlingFirst,
        overs: "1",
        wickets: "2",
        innings: "1",
        target: "",
        isSuperOver: "true",
        superOverRound: String(nextRound),
        firstInningsData: JSON.stringify(originalFirst),
        originalFirstInningsData: JSON.stringify(originalFirst),
        originalSecondInningsData: JSON.stringify(originalSecond),
        superOverFirstInningsData: "",
        superOverRounds: JSON.stringify(superOverRounds),
      },
    });
  };

  const endInnings = () => {
    if (isMatchOver) {
      showNotice(
        "Match Completed",
        "This match has already been completed.",
        "🏆",
      );
      return;
    }

    if (inningsNumber === 2) {
      setShowEndMatchModal(true);
      return;
    }

    setShowEndInningsModal(true);
  };

  const getScorecardParams = () => ({
    matchId,
    matchName,
    battingTeam,
    bowlingTeam,
    totalRuns: String(totalRuns),
    totalWicketsDown: String(totalWicketsDown),
    oversDisplay,
    crr,
    extras: String(extras),
    totalOvers: String(totalOvers),
    totalWickets: String(totalWickets),
    striker,
    nonStriker,
    currentBowler,
    balls: JSON.stringify(balls),
    retiredPlayers: JSON.stringify(retiredPlayers),
    innings: String(inningsNumber),
    target: target ? String(target) : "",
    firstInningsData: firstInningsData ? JSON.stringify(firstInningsData) : "",
    isMatchOver: isMatchOver ? "true" : "",
    matchResultMessage: matchResult?.message || "",
    isSuperOver: isSuperOver ? "true" : "",
    superOverRound: isSuperOver ? String(superOverRound) : "",
    originalFirstInningsData: originalFirstInningsData
      ? JSON.stringify(originalFirstInningsData)
      : "",
    originalSecondInningsData: originalSecondInningsData
      ? JSON.stringify(originalSecondInningsData)
      : "",
    superOverFirstInningsData: superOverFirstInningsData
      ? JSON.stringify(superOverFirstInningsData)
      : "",
    superOverRounds: JSON.stringify(superOverRounds),
  });

  const goToScorecard = () => {
    router.push({
      pathname: "/scorecard",
      params: getScorecardParams(),
    });
  };

  const goToPartnershipAnalytics = () => {
    router.push({
      pathname: "/scorecard",
      params: {
        ...getScorecardParams(),
        activeTab: "analytics",
        selectedTab: "analytics",
        focusSection: "partnerships",
        scrollTo: "partnerships",
      },
    });
  };

  const goToMatchSummary = () => {
    const resolvedFirstInnings = originalFirstInningsData || firstInningsData;
    const resolvedSecondInnings = isSuperOver
      ? originalSecondInningsData
      : createCurrentInningsSnapshot(2);

    if (!resolvedFirstInnings || !resolvedSecondInnings) {
      goToScorecard();
      return;
    }

    const resultMessage =
      matchResult?.message ||
      getSecondInningsResultMessage(totalRuns, totalWicketsDown);

    router.push({
      pathname: "/match-summary",
      params: {
        matchId,
        matchName,
        matchResultMessage: resultMessage,
        firstInningsData: JSON.stringify(resolvedFirstInnings),
        secondInningsData: JSON.stringify({
          ...resolvedSecondInnings,
          superOverRounds,
        }),
        superOverRounds: JSON.stringify(superOverRounds),
      },
    });
  };

  const saveCurrentMatch = useCallback(
    async (
      status: "in_progress" | "innings_break" | "completed" = "in_progress",
      overrides: SaveMatchOverrides = {},
    ) => {
      const currentSnapshot =
        overrides.currentSnapshot ??
        createCurrentInningsSnapshot(inningsNumber);

      const finalIsMatchOver = overrides.isMatchOver ?? isMatchOver;

      const finalMatchResult =
        overrides.matchResult !== undefined
          ? overrides.matchResult
          : matchResult;

      const finalNextBatsmanNumber =
        overrides.nextBatsmanNumber ?? nextBatsmanNumber;

      const storedOriginalFirst = originalFirstInningsData || firstInningsData;

      const storedOriginalSecond =
        overrides.originalSecondInningsData !== undefined
          ? overrides.originalSecondInningsData
          : originalSecondInningsData;

      const storedSuperOverRounds =
        overrides.superOverRounds ?? superOverRounds;

      const decisionPending =
        overrides.superOverDecisionPending ?? superOverDecisionPending;

      const originalSecondWithSuperOvers = storedOriginalSecond
        ? {
            ...storedOriginalSecond,
            superOverRounds: storedSuperOverRounds,
          }
        : null;

      const storageCurrentSnapshot =
        finalIsMatchOver && originalSecondWithSuperOvers
          ? originalSecondWithSuperOvers
          : currentSnapshot;

      const storedTotalOvers =
        finalIsMatchOver && storedOriginalFirst
          ? storedOriginalFirst.totalOvers
          : totalOvers;
      const storedTotalWickets =
        finalIsMatchOver && storedOriginalFirst
          ? storedOriginalFirst.totalWickets
          : totalWickets;
      const storedInningsNumber =
        finalIsMatchOver && originalSecondWithSuperOvers ? 2 : inningsNumber;

      const savedTarget =
        status === "innings_break" && inningsNumber === 1
          ? (currentSnapshot.target ?? null)
          : finalIsMatchOver && originalSecondWithSuperOvers
            ? (originalSecondWithSuperOvers.target ?? null)
            : target;

      await saveMatch({
        id: matchId,
        matchName,
        battingTeam: storageCurrentSnapshot.battingTeam,
        bowlingTeam: storageCurrentSnapshot.bowlingTeam,
        status,
        result: finalMatchResult?.message || "",
        scoreText:
          `${storageCurrentSnapshot.totalRuns}/` +
          `${storageCurrentSnapshot.totalWicketsDown} ` +
          `(${storageCurrentSnapshot.oversDisplay})`,
        updatedAt: new Date().toISOString(),
        superOverRounds: storedSuperOverRounds,
        data: {
          matchId,
          matchName,
          battingTeam: storageCurrentSnapshot.battingTeam,
          bowlingTeam: storageCurrentSnapshot.bowlingTeam,
          totalOvers: storedTotalOvers,
          totalWickets: storedTotalWickets,
          inningsNumber: storedInningsNumber,
          target: savedTarget,
          firstInningsData: storedOriginalFirst,
          secondInningsData: originalSecondWithSuperOvers,
          originalFirstInningsData: storedOriginalFirst,
          originalSecondInningsData: originalSecondWithSuperOvers,
          currentInningsData: storageCurrentSnapshot,
          superOverCurrentInningsData: isSuperOver ? currentSnapshot : null,
          superOverFirstInningsData: isSuperOver
            ? superOverFirstInningsData ||
              (inningsNumber === 1 ? currentSnapshot : null)
            : null,
          superOverRounds: storedSuperOverRounds,
          isSuperOver,
          superOverRound: isSuperOver ? superOverRound : null,
          superOverDecisionPending: decisionPending,
          isMatchOver: finalIsMatchOver,
          matchResult: finalMatchResult,
          nextBatsmanNumber: finalNextBatsmanNumber,
        },
      });
    },
    [
      matchId,
      matchName,
      totalOvers,
      totalWickets,
      inningsNumber,
      target,
      firstInningsData,
      originalFirstInningsData,
      originalSecondInningsData,
      createCurrentInningsSnapshot,
      isMatchOver,
      matchResult,
      nextBatsmanNumber,
      isSuperOver,
      superOverRound,
      superOverFirstInningsData,
      superOverRounds,
      superOverDecisionPending,
    ],
  );

  const saveAndExit = async () => {
    if (isExiting) return;

    setIsExiting(true);

    try {
      if (!showSetupModal) {
        const status = isMatchOver
          ? "completed"
          : inningsNumber === 1 && completedInningsSnapshot !== null
            ? "innings_break"
            : "in_progress";
        await saveCurrentMatch(status);
      }

      setShowExitModal(false);
      router.replace("/home");
    } catch (error) {
      console.warn("Unable to save before exiting.", error);
      setShowExitModal(false);
      showNotice(
        "Save Failed",
        "Your match could not be saved. Continue scoring and try again.",
        "⚠️",
      );
    } finally {
      setIsExiting(false);
    }
  };

  const isAtInningsBreak =
    inningsNumber === 1 && completedInningsSnapshot !== null;

  useEffect(() => {
    if (showSetupModal || showInningsBreakModal || isAtInningsBreak) {
      return;
    }

    const status = isMatchOver ? "completed" : "in_progress";

    const autosaveTimer = setTimeout(() => {
      void saveCurrentMatch(status).catch((error) => {
        console.warn("Automatic match save failed.", error);
      });
    }, 500);

    return () => {
      clearTimeout(autosaveTimer);
    };
  }, [
    showSetupModal,
    showInningsBreakModal,
    isAtInningsBreak,
    isMatchOver,
    saveCurrentMatch,
  ]);

  return (
    <SafeAreaView style={[styles.safeArea, themed.safeArea]}>
      <>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.container,
            themed.container,
            { width: "100%", maxWidth: 1100, alignSelf: "center" },
          ]}
        >
          <View style={styles.customHeader}>
            <TouchableOpacity
              style={[styles.headerBtn, themed.headerBtn]}
              onPress={() => setShowExitModal(true)}
              accessibilityLabel="Save and exit scoring"
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text style={[styles.homeText, themed.homeText]}>‹</Text>
            </TouchableOpacity>

            <View style={styles.headerCenterWrap}>
              <View style={styles.liveTitleRow}>
                <Text style={[styles.screenTitle, { color: colors.text }]}>
                  Scoring
                </Text>
                <View style={styles.liveBadge}>
                  <Text style={styles.liveBadgeText}>LIVE</Text>
                </View>
              </View>
              <Text
                style={[styles.screenSubtitle, { color: colors.muted }]}
                numberOfLines={1}
              >
                {matchName}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.headerBtn, themed.headerBtn]}
              onPress={() => router.push("/settings")}
              accessibilityLabel="Open settings"
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text style={[styles.homeText, themed.homeText]}>⚙️</Text>
            </TouchableOpacity>
          </View>

          {isSuperOver ? (
            <View style={styles.superOverLiveBanner}>
              <Text style={styles.superOverLiveTitle}>
                ⚡ SUPER OVER · ROUND {superOverRound}
              </Text>
              <Text style={styles.superOverLiveSubtitle}>
                1 over · 2 wickets ·{" "}
                {inningsNumber === 1 ? "First innings" : "Chase"}
              </Text>
            </View>
          ) : null}

          <View style={styles.scorePanel}>
            <View style={styles.scoreTeamsRow}>
              <View style={styles.scoreTeamSide}>
                <Text style={styles.battingTeamName} numberOfLines={1}>
                  {battingTeam}
                </Text>
                <Text style={styles.teamRoleText}>Batting</Text>
              </View>

              <View style={styles.scoreMainWrap}>
                <Text style={styles.score}>
                  {totalRuns}/{totalWicketsDown}
                </Text>
                <Text style={styles.overs}>{oversDisplay} Overs</Text>
              </View>

              <View style={styles.scoreTeamSideRight}>
                <Text style={styles.bowlingTeamName} numberOfLines={1}>
                  {bowlingTeam}
                </Text>
                <Text style={styles.teamRoleText}>Bowling</Text>
              </View>
            </View>

            <View style={styles.scoreStatsStrip}>
              <View style={styles.scoreStatItem}>
                <Text style={styles.scoreStatLabel}>CRR</Text>
                <Text style={styles.scoreStatValue}>{crr}</Text>
              </View>
              <View style={styles.scoreStatDivider} />
              <View style={styles.scoreStatItem}>
                <Text style={styles.scoreStatLabel}>Extras</Text>
                <Text style={styles.scoreStatValueYellow}>{extras}</Text>
              </View>
              <View style={styles.scoreStatDivider} />
              <View style={styles.scoreStatItem}>
                <Text style={styles.scoreStatLabel}>Wickets Left</Text>
                <Text style={styles.scoreStatValueRed}>
                  {Math.max(totalWickets - totalWicketsDown, 0)}
                </Text>
              </View>
              <View style={styles.scoreStatDivider} />
              <View style={styles.scoreStatItem}>
                <Text style={styles.scoreStatLabel}>Overs Left</Text>
                <Text style={styles.scoreStatValue}>
                  {remainingOversDisplay}
                </Text>
              </View>
              <View style={styles.scoreStatDivider} />
              <View style={styles.scoreStatItem}>
                <Text style={styles.scoreStatLabel}>Target</Text>
                <Text style={styles.scoreStatValue}>{target || "—"}</Text>
              </View>
            </View>
          </View>

          {inningsNumber === 2 && target ? (
            <View
              style={[
                styles.chaseInfoCard,
                {
                  backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.chaseEquationRow}>
                <Text
                  style={[styles.chaseEquationText, { color: colors.text }]}
                >
                  Need
                </Text>
                <Text style={styles.chaseEquationValue}>{chaseNeed}</Text>
                <Text
                  style={[styles.chaseEquationText, { color: colors.text }]}
                >
                  From
                </Text>
                <Text style={styles.chaseEquationValue}>{chaseBallsLeft}</Text>
                <Text
                  style={[styles.chaseEquationText, { color: colors.text }]}
                >
                  Balls
                </Text>
                <Text style={styles.chaseEquationAt}>@</Text>
                <Text style={styles.chaseEquationValue}>{requiredRunRate}</Text>
                <Text
                  style={[styles.chaseEquationText, { color: colors.text }]}
                >
                  RR
                </Text>
              </View>
            </View>
          ) : null}

          {freeHitPending && !isMatchOver ? (
            <View style={styles.freeHitBanner}>
              <Text style={styles.freeHitBannerIcon}>🔥</Text>
              <View style={styles.freeHitBannerTextWrap}>
                <Text style={styles.freeHitBannerTitle}>FREE HIT</Text>
                <Text style={styles.freeHitBannerText}>
                  Only Run Out is available as a dismissal.
                </Text>
              </View>
            </View>
          ) : null}

          {isMatchOver && matchResult ? (
            <View style={[styles.winnerBanner, themed.winnerBanner]}>
              <Text style={[styles.winnerBannerText, themed.winnerBannerText]}>
                {getMatchCompletedMessage(matchResult.message)}
              </Text>

              <TouchableOpacity
                style={styles.matchSummaryBannerButton}
                onPress={goToMatchSummary}
                accessibilityRole="button"
              >
                <Text style={styles.matchSummaryBannerButtonText}>
                  View Match Summary
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={[styles.tableCard, themed.tableCard]}>
            <View style={[styles.tableHeader, themed.tableHeader]}>
              <Text
                style={[
                  styles.cellName,
                  themed.cellName,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                🏏 Batters
              </Text>
              <Text
                style={[
                  styles.cell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                R
              </Text>
              <Text
                style={[
                  styles.cell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                B
              </Text>
              <Text
                style={[
                  styles.cell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                4s
              </Text>
              <Text
                style={[
                  styles.cell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                6s
              </Text>
              <Text
                style={[
                  styles.cell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                SR
              </Text>
            </View>

            {[striker, nonStriker].map((name, index) => {
              const s = batterStats[name] || {
                runs: 0,
                balls: 0,
                fours: 0,
                sixes: 0,
              };
              const sr =
                s.balls === 0 ? "0.0" : ((s.runs / s.balls) * 100).toFixed(1);

              return (
                <View
                  key={`${name}-${index}`}
                  style={[
                    styles.tableRow,
                    themed.tableRow,
                    index === 0 && styles.activeTableRow,
                  ]}
                >
                  <View style={styles.playerNameCell}>
                    <Text
                      style={[styles.cellName, themed.cellName]}
                      numberOfLines={1}
                    >
                      {index === 0 ? "🏏 " : "👤 "}
                      {name}
                    </Text>
                    {index === 0 ? (
                      <Text style={styles.strikerPill}>STR</Text>
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.cell,
                      themed.cell,
                      styles.strongCell,
                      themed.strongCell,
                    ]}
                  >
                    {s.runs}
                  </Text>
                  <Text style={[styles.cell, themed.cell]}>{s.balls}</Text>
                  <Text style={[styles.cell, themed.cell]}>{s.fours}</Text>
                  <Text style={[styles.cell, themed.cell]}>{s.sixes}</Text>
                  <Text style={[styles.cell, themed.cell]}>{sr}</Text>
                </View>
              );
            })}
          </View>

          <View style={[styles.bowlerTableCard, themed.tableCard]}>
            <View style={[styles.tableHeader, themed.tableHeader]}>
              <Text
                style={[
                  styles.bowlerCellName,
                  themed.cellName,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                🥎 Bowler
              </Text>
              <Text
                style={[
                  styles.bowlerCell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                O
              </Text>
              <Text
                style={[
                  styles.bowlerCell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                M
              </Text>
              <Text
                style={[
                  styles.bowlerCell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                R
              </Text>
              <Text
                style={[
                  styles.bowlerCell,
                  themed.cell,
                  styles.headerText,
                  themed.headerText,
                ]}
              >
                W
              </Text>
            </View>

            <View
              style={[styles.tableRow, themed.tableRow, styles.activeTableRow]}
            >
              <Text
                style={[styles.bowlerCellName, themed.cellName]}
                numberOfLines={1}
              >
                🤾🏻 {currentBowler}
              </Text>
              <Text style={[styles.bowlerCell, themed.cell]}>
                {bowlerStats.overs}
              </Text>
              <Text style={[styles.bowlerCell, themed.cell]}>
                {bowlerStats.maidens}
              </Text>
              <Text
                style={[
                  styles.bowlerCell,
                  themed.cell,
                  styles.strongCell,
                  themed.strongCell,
                ]}
              >
                {bowlerStats.runs}
              </Text>
              <Text style={[styles.bowlerCell, themed.cell]}>
                {bowlerStats.wickets}
              </Text>
            </View>
          </View>

          <View style={[styles.timelineCard, themed.timelineCard]}>
            <View style={styles.timelineHeaderRow}>
              <Text style={[styles.timelineTitle, themed.timelineTitle]}>
                <Text
                  style={[
                    styles.timelineTitleAccent,
                    themed.timelineTitleAccent,
                  ]}
                >
                  TIMELINE
                </Text>{" "}
                — Last Balls
              </Text>
              <TouchableOpacity
                onPress={goToScorecard}
                style={styles.timelineArrowButton}
                accessibilityLabel="View full scorecard"
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={[styles.timelineSeeAll, themed.timelineSeeAll]}>
                  ›
                </Text>
              </TouchableOpacity>
            </View>

            {timelineBalls.length === 0 ? (
              <Text style={[styles.emptyText, themed.emptyText]}>
                No balls yet
              </Text>
            ) : (
              <ScrollView
                ref={timelineScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.timelineWrap}
                onContentSizeChange={() =>
                  timelineScrollRef.current?.scrollToEnd({ animated: true })
                }
              >
                {timelineBalls.map((ball, index) => {
                  const isExtraBall =
                    ball.deliveryType === "wide" ||
                    ball.deliveryType === "noBall" ||
                    ball.deliveryType === "bye" ||
                    ball.deliveryType === "legBye";
                  const isFour =
                    ball.deliveryType === null && ball.label === "4";
                  const isSix =
                    ball.deliveryType === null && ball.label === "6";

                  const legalCountUpToBall = timelineBalls
                    .slice(0, index + 1)
                    .filter((item) => item.isLegal).length;
                  const showOverDivider =
                    ball.isLegal &&
                    legalCountUpToBall > 0 &&
                    legalCountUpToBall % 6 === 0 &&
                    index < timelineBalls.length - 1;

                  return (
                    <View
                      key={`${ball.label}-${index}`}
                      style={styles.timelineBallWithDivider}
                    >
                      <View
                        style={[
                          styles.ballChip,
                          themed.ballChip,
                          isFour && styles.fourBallChip,
                          isSix && styles.sixBallChip,
                          isExtraBall && styles.extraBallChip,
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
                                  : isExtraBall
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
                      {showOverDivider ? (
                        <Text style={styles.overDivider}>|</Text>
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>

          <View style={styles.scoringPadCard}>
            <View style={styles.padSectionTitleRow}>
              <View style={styles.padLine} />
              <Text style={styles.padSectionTitle}>EXTRAS</Text>
              <View style={styles.padLine} />
            </View>
            <View style={styles.deliveryGrid}>
              {deliveryOptions
                .filter((item) =>
                  ["wide", "noBall", "bye", "legBye"].includes(item.value),
                )
                .map((item) => {
                  const icon =
                    item.value === "wide"
                      ? "↔️"
                      : item.value === "noBall"
                        ? "🚫"
                        : item.value === "bye"
                          ? "🏃"
                          : "🏃";
                  const shortcut =
                    item.value === "wide"
                      ? extrasBreakdown.wides
                      : item.value === "noBall"
                        ? extrasBreakdown.noBalls
                        : item.value === "bye"
                          ? extrasBreakdown.byes
                          : extrasBreakdown.legByes;
                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.deliveryButton,
                        selectedType === item.value &&
                          styles.deliveryButtonActive,
                      ]}
                      onPress={() =>
                        setSelectedType(
                          selectedType === item.value ? null : item.value,
                        )
                      }
                      accessibilityLabel={item.label}
                      accessibilityState={{
                        selected: selectedType === item.value,
                      }}
                      accessibilityRole="button"
                    >
                      <Text style={styles.deliveryIcon}>{icon}</Text>
                      <Text
                        style={[
                          styles.deliveryButtonText,
                          selectedType === item.value &&
                            styles.deliveryButtonTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {item.value === "wide"
                          ? "Wd"
                          : item.value === "noBall"
                            ? "Nb"
                            : item.value === "bye"
                              ? "B"
                              : "Lb"}{" "}
                        ({shortcut})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </View>

            <View style={styles.padSectionTitleRow}>
              <View style={styles.padLine} />
              <Text style={styles.padSectionTitle}>WICKETS</Text>
              <View style={styles.padLine} />
            </View>
            <View style={styles.wicketActionGrid}>
              {deliveryOptions
                .filter((item) =>
                  ["wicket", "wideWicket", "noBallWicket"].includes(item.value),
                )
                .map((item) => {
                  const icon =
                    item.value === "wicket"
                      ? "🎯"
                      : item.value === "wideWicket"
                        ? "↔️"
                        : "🚫";
                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.wicketDeliveryButton,
                        selectedType === item.value &&
                          styles.wicketDeliveryButtonActive,
                      ]}
                      onPress={() =>
                        setSelectedType(
                          selectedType === item.value ? null : item.value,
                        )
                      }
                      accessibilityLabel={item.label}
                      accessibilityState={{
                        selected: selectedType === item.value,
                      }}
                      accessibilityRole="button"
                    >
                      <Text style={styles.wicketDeliveryIcon}>{icon}</Text>
                      <Text
                        style={[
                          styles.wicketDeliveryText,
                          selectedType === item.value &&
                            styles.deliveryButtonTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </View>

            <View style={styles.padSectionTitleRow}>
              <View style={styles.padLine} />
              <Text style={styles.padSectionTitle}>RUNS</Text>
              <View style={styles.padLine} />
            </View>
            <View style={styles.runGrid}>
              {[0, 1, 2, 3, 4, 5, 6].map((run) => {
                const disabled = isRunOptionDisabled(run);

                return (
                  <TouchableOpacity
                    key={run}
                    style={[
                      styles.runButton,
                      run === 4 && styles.fourRunButton,
                      run === 6 && styles.sixRunButton,
                      disabled && styles.runButtonDisabled,
                    ]}
                    disabled={disabled}
                    onPress={() => addBall(run)}
                    accessibilityLabel={`Add ${run} run${run === 1 ? "" : "s"}`}
                    accessibilityState={{ disabled }}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.runButtonText,
                        disabled && styles.runButtonTextDisabled,
                      ]}
                    >
                      {run}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.quickActions}>
            <TouchableOpacity
              style={styles.quickActionButton}
              onPress={undoLastBall}
              accessibilityLabel="Undo last ball"
              accessibilityRole="button"
            >
              <Text style={styles.quickActionIcon}>↩️</Text>
              <Text
                style={styles.quickActionText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                allowFontScaling={false}
              >
                Undo
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickActionButton}
              onPress={switchStrike}
              accessibilityRole="button"
            >
              <Text style={styles.quickActionIcon}>🔁</Text>
              <Text
                style={styles.quickActionText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                allowFontScaling={false}
              >
                Swap Strike
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickActionButton}
              onPress={openRetireModal}
              accessibilityRole="button"
            >
              <Text style={styles.quickActionIcon}>👤</Text>
              <Text
                style={styles.quickActionText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                allowFontScaling={false}
              >
                Retire
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.inningsActions}>
            <TouchableOpacity
              style={styles.scorecardActionButton}
              onPress={goToScorecard}
              accessibilityRole="button"
            >
              <Text style={styles.bottomActionIcon}>📋</Text>
              <Text
                style={styles.bottomActionLabel}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                allowFontScaling={false}
              >
                Scorecard
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.partnershipActionButton}
              onPress={goToPartnershipAnalytics}
              accessibilityRole="button"
            >
              <Text style={styles.partnershipIcon}>🤝</Text>
              <View style={styles.partnershipTextBox}>
                <Text
                  style={styles.partnershipLabel}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                  allowFontScaling={false}
                >
                  Partnership
                </Text>
                <Text
                  style={styles.partnershipValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                  allowFontScaling={false}
                >
                  {currentPartnership.runs}({currentPartnership.balls})
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.endInningsActionButton}
              onPress={endInnings}
              accessibilityRole="button"
            >
              <Text style={styles.endActionIcon}>🚩</Text>
              <Text
                style={styles.endActionLabel}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.68}
                allowFontScaling={false}
              >
                End Innings
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <Modal
          visible={showEndInningsModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowEndInningsModal(false)}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>🏏</Text>
              </View>

              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                {isSuperOver ? "End Super Over Innings?" : "End 1st Innings?"}
              </Text>
              <Text
                style={[styles.darkModalSubtitle, themed.darkModalSubtitle]}
              >
                {isSuperOver
                  ? "Confirm the first Super Over innings before the chase."
                  : "Please confirm before starting the chase."}
              </Text>

              <View style={styles.inningsScorePreview}>
                <Text style={styles.previewTeamName}>{battingTeam}</Text>
                <Text style={styles.previewScoreText}>
                  {totalRuns}/{totalWicketsDown}
                </Text>
                <Text style={styles.previewOversText}>
                  Overs {oversDisplay}
                </Text>
              </View>

              <View style={styles.targetPreviewBadge}>
                <Text style={styles.targetPreviewLabel}>
                  Target for {bowlingTeam}
                </Text>
                <Text style={styles.targetPreviewValue}>{totalRuns + 1}</Text>
              </View>

              <View style={styles.darkModalActionsRow}>
                <TouchableOpacity
                  style={[
                    styles.darkSecondaryButton,
                    themed.darkSecondaryButton,
                  ]}
                  onPress={() => setShowEndInningsModal(false)}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.darkSecondaryButtonText,
                      themed.darkSecondaryButtonText,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.76}
                    allowFontScaling={false}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.darkDangerButton}
                  onPress={confirmEndFirstInnings}
                  accessibilityRole="button"
                >
                  <Text
                    style={styles.darkPrimaryButtonText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}
                    allowFontScaling={false}
                  >
                    End Innings
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showInningsBreakModal}
          transparent
          animationType="fade"
          onRequestClose={() => undefined}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>⏱️</Text>
              </View>

              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                {isSuperOver ? "Super Over Break" : "Innings Break"}
              </Text>
              <Text
                style={[styles.darkModalSubtitle, themed.darkModalSubtitle]}
              >
                {bowlingTeam} will chase{" "}
                {completedInningsSnapshot?.target || totalRuns + 1}.
              </Text>

              <View style={[styles.breakSummaryCard, themed.breakSummaryCard]}>
                <View>
                  <Text style={[styles.breakLabel, themed.breakLabel]}>
                    {isSuperOver
                      ? `Super Over ${superOverRound}`
                      : "1st Innings"}
                  </Text>
                  <Text style={[styles.breakTeam, themed.breakTeam]}>
                    {battingTeam}
                  </Text>
                </View>
                <View style={styles.breakScoreWrap}>
                  <Text style={styles.breakScore}>
                    {completedInningsSnapshot?.totalRuns ?? totalRuns}/
                    {completedInningsSnapshot?.totalWicketsDown ??
                      totalWicketsDown}
                  </Text>
                  <Text style={[styles.breakOvers, themed.breakOvers]}>
                    ({completedInningsSnapshot?.oversDisplay ?? oversDisplay})
                  </Text>
                </View>
              </View>

              <View style={styles.targetLargeCard}>
                <Text style={styles.targetLargeLabel}>Target</Text>
                <Text style={styles.targetLargeValue}>
                  {completedInningsSnapshot?.target || totalRuns + 1}
                </Text>
                <Text style={styles.targetLargeHint}>
                  {bowlingTeam} need{" "}
                  {completedInningsSnapshot?.target || totalRuns + 1} runs to
                  win
                </Text>
              </View>

              <TouchableOpacity
                style={styles.darkPrimaryFullButton}
                onPress={handleStartSecondInnings}
                accessibilityRole="button"
              >
                <Text style={styles.darkPrimaryButtonText}>
                  Start 2nd Innings
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.darkOutlineFullButton,
                  themed.darkOutlineFullButton,
                  isOpeningBreakScorecard && styles.disabledButton,
                ]}
                onPress={handleBreakScorecard}
                disabled={isOpeningBreakScorecard}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.darkOutlineButtonText,
                    themed.darkOutlineButtonText,
                  ]}
                >
                  {isOpeningBreakScorecard ? "Opening..." : "View Scorecard"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showEndMatchModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowEndMatchModal(false)}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>🏁</Text>
              </View>

              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                End Match?
              </Text>
              <Text
                style={[styles.darkModalSubtitle, themed.darkModalSubtitle]}
              >
                Confirm final score for the second innings.
              </Text>

              <View style={styles.inningsScorePreview}>
                <Text style={styles.previewTeamName}>{battingTeam}</Text>
                <Text style={styles.previewScoreText}>
                  {totalRuns}/{totalWicketsDown}
                </Text>
                <Text style={styles.previewOversText}>
                  Overs {oversDisplay}
                </Text>
              </View>

              <View style={styles.darkModalActionsRow}>
                <TouchableOpacity
                  style={[
                    styles.darkSecondaryButton,
                    themed.darkSecondaryButton,
                  ]}
                  onPress={() => setShowEndMatchModal(false)}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.darkSecondaryButtonText,
                      themed.darkSecondaryButtonText,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.76}
                    allowFontScaling={false}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.darkDangerButton}
                  onPress={confirmEndMatch}
                  accessibilityRole="button"
                >
                  <Text
                    style={styles.darkPrimaryButtonText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}
                    allowFontScaling={false}
                  >
                    End Match
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showSuperOverOfferModal}
          transparent
          animationType="fade"
          onRequestClose={() => undefined}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>🤝</Text>
              </View>

              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                {superOverRounds.length > 0 ? "Super Over Tied" : "Match Tied"}
              </Text>
              <Text
                style={[styles.darkModalSubtitle, themed.darkModalSubtitle]}
              >
                {superOverRounds.length > 0
                  ? "The Super Over also finished level. Play another Super Over?"
                  : "Both teams finished on the same score. Play a Super Over?"}
              </Text>

              <View style={styles.darkModalActionsRow}>
                <TouchableOpacity
                  style={[
                    styles.darkSecondaryButton,
                    themed.darkSecondaryButton,
                  ]}
                  onPress={finishTiedMatchWithoutAnotherSuperOver}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.darkSecondaryButtonText,
                      themed.darkSecondaryButtonText,
                    ]}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.68}
                    allowFontScaling={false}
                  >
                    End as Tie
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.superOverPlayButton}
                  onPress={askWhoBatsFirstInSuperOver}
                  accessibilityRole="button"
                >
                  <Text
                    style={styles.darkPrimaryButtonText}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.68}
                    allowFontScaling={false}
                  >
                    {superOverRounds.length > 0
                      ? "Another Super Over"
                      : "Play Super Over"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showSuperOverBatFirstModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowSuperOverBatFirstModal(false)}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>⚡</Text>
              </View>

              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                Who Bats First?
              </Text>
              <Text
                style={[styles.darkModalSubtitle, themed.darkModalSubtitle]}
              >
                Select the team that will bat first in Super Over{" "}
                {superOverRounds.length + 1}.
              </Text>

              <View style={styles.superOverTeamActions}>
                {[
                  originalFirstInningsData?.battingTeam,
                  originalFirstInningsData?.bowlingTeam,
                ]
                  .filter((team): team is string => Boolean(team))
                  .map((team) => (
                    <TouchableOpacity
                      key={team}
                      style={[
                        styles.superOverTeamButton,
                        { backgroundColor: colors.primary },
                      ]}
                      onPress={() => startSuperOverWithTeam(team)}
                      accessibilityRole="button"
                    >
                      <Text
                        style={styles.superOverTeamButtonText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.62}
                        allowFontScaling={false}
                      >
                        🏏 {team}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </View>

              <TouchableOpacity
                style={[
                  styles.darkOutlineFullButton,
                  themed.darkOutlineFullButton,
                ]}
                onPress={() => {
                  setShowSuperOverBatFirstModal(false);
                  setShowSuperOverOfferModal(true);
                }}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.darkOutlineButtonText,
                    themed.darkOutlineButtonText,
                  ]}
                >
                  Back
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showMatchCompleteModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowMatchCompleteModal(false)}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>🏆</Text>
              </View>

              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                Match Completed
              </Text>
              <Text
                style={[
                  styles.matchCompleteDarkText,
                  themed.matchCompleteDarkText,
                ]}
              >
                {getMatchCompletedMessage(matchResult?.message)}
              </Text>

              <TouchableOpacity
                style={styles.darkPrimaryFullButton}
                onPress={() => {
                  setShowMatchCompleteModal(false);
                  goToMatchSummary();
                }}
                accessibilityRole="button"
              >
                <Text style={styles.darkPrimaryButtonText}>
                  View Match Summary
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.darkOutlineFullButton,
                  themed.darkOutlineFullButton,
                ]}
                onPress={() => {
                  setShowMatchCompleteModal(false);
                  goToScorecard();
                }}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.darkOutlineButtonText,
                    themed.darkOutlineButtonText,
                  ]}
                >
                  View Scorecard
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.darkOutlineFullButton,
                  themed.darkOutlineFullButton,
                ]}
                onPress={() => setShowMatchCompleteModal(false)}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.darkOutlineButtonText,
                    themed.darkOutlineButtonText,
                  ]}
                >
                  Close
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={noticeModal !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setNoticeModal(null)}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>
                  {noticeModal?.icon || "ℹ️"}
                </Text>
              </View>

              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                {noticeModal?.title}
              </Text>
              <Text
                style={[styles.darkModalSubtitle, themed.darkModalSubtitle]}
              >
                {noticeModal?.message}
              </Text>

              <TouchableOpacity
                style={styles.darkPrimaryFullButton}
                onPress={() => setNoticeModal(null)}
                accessibilityRole="button"
              >
                <Text style={styles.darkPrimaryButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showExitModal}
          transparent
          animationType="fade"
          onRequestClose={() => {
            if (!isExiting) setShowExitModal(false);
          }}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>💾</Text>
              </View>
              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                Save and Exit?
              </Text>
              <Text
                style={[styles.darkModalSubtitle, themed.darkModalSubtitle]}
              >
                Save the current match before returning home.
              </Text>
              <TouchableOpacity
                style={[
                  styles.darkPrimaryFullButton,
                  isExiting && styles.disabledAction,
                ]}
                onPress={() => void saveAndExit()}
                disabled={isExiting}
                accessibilityRole="button"
              >
                <Text style={styles.darkPrimaryButtonText}>
                  {isExiting
                    ? "Saving..."
                    : showSetupModal
                      ? "Exit Setup"
                      : "Save and Exit"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.darkOutlineFullButton,
                  themed.darkOutlineFullButton,
                ]}
                onPress={() => setShowExitModal(false)}
                disabled={isExiting}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.darkOutlineButtonText,
                    themed.darkOutlineButtonText,
                  ]}
                >
                  Continue Scoring
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showFreeHitDecisionModal}
          transparent
          animationType="fade"
          onRequestClose={() => undefined}
        >
          <View
            style={[
              styles.darkModalOverlay,
              themed.darkModalOverlay,
              modalInsetsStyle,
            ]}
          >
            <View style={[styles.darkModalCard, themed.darkModalCard]}>
              <View style={[styles.modalIconCircle, themed.modalIconCircle]}>
                <Text style={styles.modalIconText}>🔥</Text>
              </View>

              <Text style={[styles.darkModalTitle, themed.darkModalTitle]}>
                Free Hit?
              </Text>
              <Text
                style={[styles.darkModalSubtitle, themed.darkModalSubtitle]}
              >
                Should the next delivery be marked as a free hit?
              </Text>

              <View style={styles.freeHitDecisionActions}>
                <TouchableOpacity
                  style={[
                    styles.freeHitDecisionButton,
                    styles.freeHitDecisionNoButton,
                    themed.darkSecondaryButton,
                  ]}
                  onPress={() => resolveFreeHitDecision(false)}
                  accessibilityLabel="Do not apply a free hit"
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.freeHitDecisionNoText,
                      themed.darkSecondaryButtonText,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}
                    allowFontScaling={false}
                  >
                    No Free Hit
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.freeHitDecisionButton,
                    styles.freeHitDecisionYesButton,
                  ]}
                  onPress={() => resolveFreeHitDecision(true)}
                  accessibilityLabel="Apply a free hit to the next delivery"
                  accessibilityRole="button"
                >
                  <Text
                    style={styles.freeHitDecisionYesText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}
                    allowFontScaling={false}
                  >
                    Yes, Free Hit
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showSetupModal}
          transparent
          animationType="slide"
          onRequestClose={() => undefined}
        >
          <KeyboardAvoidingView
            style={[styles.modalOverlay, themed.modalOverlay, modalInsetsStyle]}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <ScrollView
              ref={setupModalScrollRef}
              style={[
                styles.modalCard,
                styles.modalScrollableCard,
                themed.modalCard,
              ]}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <Text style={[styles.modalTitle, themed.modalTitle]}>
                Opening Details
              </Text>

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Batsman 1 <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TextInput
                ref={setupBatsman1InputRef}
                style={[styles.modalInput, themed.modalInput]}
                placeholder="Batsman 1 name"
                placeholderTextColor={colors.muted}
                value={setupBatsman1}
                onChangeText={setSetupBatsman1}
                maxLength={30}
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() =>
                  scrollModalInputIntoView(setupModalScrollRef, 70)
                }
                onSubmitEditing={() => setupBatsman2InputRef.current?.focus()}
              />

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Batsman 2 <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TextInput
                ref={setupBatsman2InputRef}
                style={[styles.modalInput, themed.modalInput]}
                placeholder="Batsman 2 name"
                placeholderTextColor={colors.muted}
                value={setupBatsman2}
                onChangeText={setSetupBatsman2}
                maxLength={30}
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() =>
                  scrollModalInputIntoView(setupModalScrollRef, 155)
                }
                onSubmitEditing={() => setupBowlerInputRef.current?.focus()}
              />

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Who is on strike? <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={styles.optionRow}>
                <TouchableOpacity
                  style={[
                    styles.choiceButton,
                    themed.choiceButton,
                    setupStriker === "b1" && styles.choiceActive,
                    setupStriker === "b1" && themed.choiceActive,
                  ]}
                  onPress={() => setSetupStriker("b1")}
                  accessibilityLabel="Select batsman 1 as striker"
                  accessibilityState={{ selected: setupStriker === "b1" }}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.choiceText, themed.choiceText]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.62}
                    allowFontScaling={false}
                  >
                    {setupBatsman1 || "Batsman 1"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.choiceButton,
                    themed.choiceButton,
                    setupStriker === "b2" && styles.choiceActive,
                    setupStriker === "b2" && themed.choiceActive,
                  ]}
                  onPress={() => setSetupStriker("b2")}
                  accessibilityLabel="Select batsman 2 as striker"
                  accessibilityState={{ selected: setupStriker === "b2" }}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.choiceText, themed.choiceText]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.62}
                    allowFontScaling={false}
                  >
                    {setupBatsman2 || "Batsman 2"}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Opening bowler <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TextInput
                ref={setupBowlerInputRef}
                style={[styles.modalInput, themed.modalInput]}
                placeholder="Opening bowler name"
                placeholderTextColor={colors.muted}
                value={setupBowler}
                onChangeText={setSetupBowler}
                maxLength={30}
                returnKeyType="done"
                onFocus={() =>
                  scrollModalInputIntoView(setupModalScrollRef, 330)
                }
              />

              <TouchableOpacity
                style={styles.modalPrimaryButton}
                onPress={startScoring}
                accessibilityRole="button"
              >
                <Text style={styles.modalPrimaryText}>Start Scoring</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>

        <Modal
          visible={showBowlerModal}
          transparent
          animationType="slide"
          onRequestClose={() => undefined}
        >
          <KeyboardAvoidingView
            style={[styles.modalOverlay, themed.modalOverlay, modalInsetsStyle]}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <ScrollView
              ref={bowlerModalScrollRef}
              style={[
                styles.modalCard,
                styles.modalScrollableCard,
                themed.modalCard,
              ]}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <Text style={[styles.modalTitle, themed.modalTitle]}>
                Over Complete
              </Text>
              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Next bowler <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TextInput
                style={[styles.modalInput, themed.modalInput]}
                placeholder="Next bowler name"
                placeholderTextColor={colors.muted}
                value={bowlerInput}
                onChangeText={setBowlerInput}
                maxLength={30}
                returnKeyType="done"
                onFocus={() =>
                  scrollModalInputIntoView(bowlerModalScrollRef, 70)
                }
              />

              <View style={styles.suggestionWrap}>
                {bowlerHistory.map((name) => (
                  <TouchableOpacity
                    key={name}
                    style={[styles.suggestionChip, themed.suggestionChip]}
                    onPress={() => setBowlerInput(name)}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[styles.suggestionText, themed.suggestionText]}
                    >
                      {name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={styles.modalPrimaryButton}
                onPress={confirmBowler}
                accessibilityRole="button"
              >
                <Text style={styles.modalPrimaryText}>OK</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>

        <Modal
          visible={showWicketModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowWicketModal(false)}
        >
          <KeyboardAvoidingView
            style={[styles.modalOverlay, themed.modalOverlay, modalInsetsStyle]}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <ScrollView
              ref={wicketModalScrollRef}
              style={[
                styles.modalCard,
                styles.modalScrollableCard,
                themed.modalCard,
              ]}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <Text style={[styles.modalTitle, themed.modalTitle]}>
                Wicket Details
              </Text>

              {freeHitPending ? (
                <View style={styles.freeHitModalNotice}>
                  <Text style={styles.freeHitModalNoticeText}>
                    🔥 Free Hit: only Run Out can be selected.
                  </Text>
                </View>
              ) : null}

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Who got out? <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={styles.optionRow}>
                <TouchableOpacity
                  style={[
                    styles.choiceButton,
                    themed.choiceButton,
                    outPlayer === "striker" && styles.choiceActive,
                    outPlayer === "striker" && themed.choiceActive,
                  ]}
                  onPress={() => setOutPlayer("striker")}
                  accessibilityLabel={`Select ${striker} as dismissed batter`}
                  accessibilityState={{ selected: outPlayer === "striker" }}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.choiceText, themed.choiceText]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.62}
                    allowFontScaling={false}
                  >
                    {striker}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.choiceButton,
                    themed.choiceButton,
                    outPlayer === "nonStriker" && styles.choiceActive,
                    outPlayer === "nonStriker" && themed.choiceActive,
                    isOnlyStrikerDismissal(wicketType) && styles.disabledOption,
                  ]}
                  disabled={isOnlyStrikerDismissal(wicketType)}
                  onPress={() => setOutPlayer("nonStriker")}
                  accessibilityLabel={`Select ${nonStriker} as dismissed batter`}
                  accessibilityState={{
                    selected: outPlayer === "nonStriker",
                    disabled: isOnlyStrikerDismissal(wicketType),
                  }}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.choiceText, themed.choiceText]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.62}
                    allowFontScaling={false}
                  >
                    {nonStriker}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Dismissal Type <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={styles.wicketGrid}>
                {wicketOptions.map((item) => (
                  <TouchableOpacity
                    key={item.value}
                    style={[
                      styles.wicketOption,
                      themed.wicketOption,
                      wicketType === item.value && styles.choiceActive,
                      wicketType === item.value && themed.choiceActive,
                      isWicketTypeDisabled(item.value) && styles.disabledOption,
                    ]}
                    disabled={isWicketTypeDisabled(item.value)}
                    onPress={() => {
                      if (isWicketTypeDisabled(item.value)) return;

                      setWicketType(item.value);

                      if (isOnlyStrikerDismissal(item.value)) {
                        setOutPlayer("striker");
                      }

                      if (isBowlerDismissal(item.value)) {
                        setWicketHelper(currentBowler);
                      } else {
                        setWicketHelper("");
                      }
                    }}
                    accessibilityLabel={item.label}
                    accessibilityState={{
                      selected: wicketType === item.value,
                      disabled: isWicketTypeDisabled(item.value),
                    }}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[styles.choiceText, themed.choiceText]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.62}
                      allowFontScaling={false}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                {wicketHelperLabel}
                {isManualHelperRequired(wicketType) ? (
                  <Text style={styles.requiredStar}> *</Text>
                ) : null}
              </Text>
              <TextInput
                ref={wicketHelperInputRef}
                style={[
                  styles.modalInput,
                  themed.modalInput,
                  isBowlerDismissal(wicketType) && themed.readOnlyInput,
                ]}
                placeholder={wicketHelperPlaceholder}
                placeholderTextColor={colors.muted}
                value={
                  isBowlerDismissal(wicketType) ? currentBowler : wicketHelper
                }
                onChangeText={setWicketHelper}
                editable={!isBowlerDismissal(wicketType)}
                maxLength={30}
                returnKeyType={
                  totalWicketsDown + 1 < totalWickets ? "next" : "done"
                }
                blurOnSubmit={false}
                onFocus={() =>
                  scrollModalInputIntoView(wicketModalScrollRef, 300)
                }
                onSubmitEditing={() => {
                  if (totalWicketsDown + 1 < totalWickets) {
                    newBatterInputRef.current?.focus();
                  }
                }}
              />

              {totalWicketsDown + 1 < totalWickets && (
                <>
                  <Text style={[styles.modalLabel, themed.modalLabel]}>
                    New batter <Text style={styles.requiredStar}>*</Text>
                  </Text>
                  <TextInput
                    ref={newBatterInputRef}
                    style={[styles.modalInput, themed.modalInput]}
                    placeholder="New Batsman Name"
                    placeholderTextColor={colors.muted}
                    value={newBatsmanName}
                    onChangeText={setNewBatsmanName}
                    maxLength={30}
                    returnKeyType="done"
                    onFocus={() =>
                      scrollModalInputIntoView(wicketModalScrollRef, 410)
                    }
                  />
                </>
              )}

              <TouchableOpacity
                style={styles.modalPrimaryButton}
                onPress={confirmWicket}
                accessibilityRole="button"
              >
                <Text style={styles.modalPrimaryText}>Confirm Wicket</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowWicketModal(false)}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>

        <Modal
          visible={showRetireModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowRetireModal(false)}
        >
          <KeyboardAvoidingView
            style={[styles.modalOverlay, themed.modalOverlay, modalInsetsStyle]}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <ScrollView
              ref={retireModalScrollRef}
              style={[
                styles.modalCard,
                styles.modalScrollableCard,
                themed.modalCard,
              ]}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <Text style={[styles.modalTitle, themed.modalTitle]}>
                Retire Batsman
              </Text>

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Who retires? <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={styles.optionRow}>
                <TouchableOpacity
                  style={[
                    styles.choiceButton,
                    themed.choiceButton,
                    retirePlayer === "striker" && styles.choiceActive,
                    retirePlayer === "striker" && themed.choiceActive,
                  ]}
                  onPress={() => setRetirePlayer("striker")}
                  accessibilityLabel={`Retire ${striker}`}
                  accessibilityState={{ selected: retirePlayer === "striker" }}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.choiceText, themed.choiceText]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.62}
                    allowFontScaling={false}
                  >
                    {striker}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.choiceButton,
                    themed.choiceButton,
                    retirePlayer === "nonStriker" && styles.choiceActive,
                    retirePlayer === "nonStriker" && themed.choiceActive,
                  ]}
                  onPress={() => setRetirePlayer("nonStriker")}
                  accessibilityLabel={`Retire ${nonStriker}`}
                  accessibilityState={{
                    selected: retirePlayer === "nonStriker",
                  }}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.choiceText, themed.choiceText]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.62}
                    allowFontScaling={false}
                  >
                    {nonStriker}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                Reason <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={styles.wicketGrid}>
                {retireOptions.map((reason) => (
                  <TouchableOpacity
                    key={reason}
                    style={[
                      styles.wicketOption,
                      themed.wicketOption,
                      retireReason === reason && styles.choiceActive,
                      retireReason === reason && themed.choiceActive,
                    ]}
                    onPress={() => setRetireReason(reason)}
                    accessibilityLabel={reason}
                    accessibilityState={{ selected: retireReason === reason }}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[styles.choiceText, themed.choiceText]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.62}
                      allowFontScaling={false}
                    >
                      {reason}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.modalLabel, themed.modalLabel]}>
                New batsman <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TextInput
                style={[styles.modalInput, themed.modalInput]}
                placeholder="New Batsman Name"
                placeholderTextColor={colors.muted}
                value={retireNewBatsmanName}
                onChangeText={setRetireNewBatsmanName}
                maxLength={30}
                returnKeyType="done"
                onFocus={() =>
                  scrollModalInputIntoView(retireModalScrollRef, 300)
                }
              />

              <TouchableOpacity
                style={styles.modalPrimaryButton}
                onPress={confirmRetire}
                accessibilityRole="button"
              >
                <Text style={styles.modalPrimaryText}>Confirm Retire</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowRetireModal(false)}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      </>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerBtnText: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "900",
    marginTop: -3,
  },
  matchTitleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  matchTeam: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    maxWidth: 95,
  },
  vsBadge: {
    backgroundColor: "#FACC15",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  vsText: {
    color: "#111827",
    fontSize: 11,
    fontWeight: "900",
  },

  statsRow: { flexDirection: "row", gap: 8, marginTop: 10, marginBottom: 10 },
  statBox: {
    flex: 1,
    backgroundColor: "#1E293B",
    borderRadius: 12,
    padding: 9,
    alignItems: "center",
  },
  statLabel: { color: "#94A3B8", fontSize: 11 },
  statValue: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  bowlerRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: "#334155",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  bowlerName: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
  bowlerFigures: { color: "#FACC15", fontSize: 14, fontWeight: "900" },

  sectionTitle: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 6,
  },
  emptyText: { color: "#94A3B8", fontSize: 12 },
  undoButton: {
    flex: 1,
    backgroundColor: "#7F1D1D",
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: "center",
  },
  swapButton: {
    flex: 1,
    backgroundColor: "#1E3A8A",
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: "center",
  },
  retireButton: {
    flex: 1,
    backgroundColor: "#7C2D12",
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: "center",
  },
  scorecardSmallButton: {
    flex: 1,
    backgroundColor: "#16A34A",
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: "center",
  },
  endSmallButton: {
    flex: 1,
    backgroundColor: "#DC2626",
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: "center",
  },
  actionText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 11,
  },

  extrasSummaryRow: {
    backgroundColor: "#1E293B",
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#334155",
  },
  extrasSummaryText: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },

  bottomActions: { marginTop: 14, gap: 8 },
  scorecardButton: {
    backgroundColor: "#16A34A",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  endInningsButton: {
    backgroundColor: "#DC2626",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  bottomText: { color: "#FFFFFF", fontWeight: "900" },

  darkModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.82)",
    justifyContent: "center",
    padding: 20,
  },
  darkModalCard: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "90%",
    alignSelf: "center",
    backgroundColor: "#0F172A",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "#334155",
  },
  modalIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#334155",
  },
  modalIconText: {
    fontSize: 26,
  },
  darkModalTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    textAlign: "center",
  },
  darkModalSubtitle: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 5,
    lineHeight: 18,
  },
  inningsScorePreview: {
    backgroundColor: "#16A34A",
    borderRadius: 18,
    padding: 14,
    marginTop: 16,
    alignItems: "center",
  },
  previewTeamName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
  previewScoreText: {
    color: "#FFFFFF",
    fontSize: 38,
    fontWeight: "900",
    marginTop: 2,
  },
  previewOversText: {
    color: "#DCFCE7",
    fontSize: 12,
    fontWeight: "800",
  },
  targetPreviewBadge: {
    backgroundColor: "#FACC15",
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  targetPreviewLabel: {
    color: "#111827",
    fontSize: 12,
    fontWeight: "900",
  },
  targetPreviewValue: {
    color: "#111827",
    fontSize: 22,
    fontWeight: "900",
  },
  darkModalActionsRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginTop: 16,
  },
  darkSecondaryButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    backgroundColor: "#1E293B",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#334155",
  },
  darkSecondaryButtonText: {
    width: "100%",
    color: "#CBD5E1",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  darkDangerButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    backgroundColor: "#DC2626",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  darkPrimaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  breakSummaryCard: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#334155",
  },
  breakLabel: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  breakTeam: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
    marginTop: 3,
  },
  breakScoreWrap: {
    alignItems: "flex-end",
  },
  breakScore: {
    color: "#22C55E",
    fontSize: 24,
    fontWeight: "900",
  },
  breakOvers: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "800",
  },
  targetLargeCard: {
    backgroundColor: "#FACC15",
    borderRadius: 18,
    padding: 14,
    marginTop: 12,
    alignItems: "center",
  },
  targetLargeLabel: {
    color: "#111827",
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  targetLargeValue: {
    color: "#111827",
    fontSize: 40,
    fontWeight: "900",
    lineHeight: 46,
  },
  targetLargeHint: {
    color: "#374151",
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  darkPrimaryFullButton: {
    backgroundColor: "#16A34A",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 14,
  },
  darkOutlineFullButton: {
    backgroundColor: "transparent",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#22C55E",
  },
  darkOutlineButtonText: {
    color: "#22C55E",
    fontSize: 14,
    fontWeight: "900",
  },
  disabledButton: {
    opacity: 0.55,
  },
  matchCompleteDarkText: {
    color: "#DCFCE7",
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 12,
    lineHeight: 24,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "90%",
    alignSelf: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
  },
  modalStaticContent: {
    padding: 18,
  },
  modalScrollableCard: {
    flexGrow: 0,
    flexShrink: 1,
  },
  modalScrollContent: {
    padding: 18,
    paddingBottom: 16,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#111827",
    marginBottom: 12,
  },
  modalLabel: {
    color: "#111827",
    fontWeight: "800",
    marginTop: 12,
    marginBottom: 8,
  },
  requiredStar: {
    color: "#DC2626",
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: "#111827",
    marginBottom: 10,
  },
  optionRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  choiceButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 44,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  choiceActive: {
    backgroundColor: "#16A34A",
    borderColor: "#16A34A",
  },
  choiceText: {
    width: "100%",
    color: "#111827",
    fontWeight: "800",
    fontSize: 12,
    textAlign: "center",
    includeFontPadding: false,
  },
  wicketGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  wicketOption: {
    width: "31%",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  suggestionWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  suggestionChip: {
    backgroundColor: "#E5E7EB",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  suggestionText: { color: "#111827", fontWeight: "700" },
  modalPrimaryButton: {
    backgroundColor: "#16A34A",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 14,
  },
  modalPrimaryText: { color: "#FFFFFF", fontWeight: "900", fontSize: 15 },
  modalCancelButton: {
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 6,
  },
  modalCancelText: { color: "#DC2626", fontWeight: "900" },
  safeArea: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  bowlerSetupInput: {
    marginTop: 14,
  },
  disabledOption: {
    opacity: 0.35,
  },
  winnerBanner: {
    backgroundColor: "#14532D",
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#22C55E",
  },
  winnerBannerTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
    textAlign: "center",
  },
  winnerBannerText: {
    color: "#DCFCE7",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 20,
    marginTop: 6,
  },
  matchSummaryBannerButton: {
    backgroundColor: "#22C55E",
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignItems: "center",
    marginTop: 10,
  },
  matchSummaryBannerButtonText: {
    color: "#052E16",
    fontSize: 12,
    fontWeight: "900",
  },
  matchCompleteText: {
    color: "#111827",
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 23,
    textAlign: "center",
    marginTop: 4,
  },
  matchCompleteActions: {
    marginTop: 6,
  },

  teamSection: {
    flex: 1,
  },

  scoreActions: {
    width: 54,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginHorizontal: 8,
  },

  scoreSection: {
    flex: 1,
    alignItems: "flex-end",
  },

  scorecardMiniButton: {
    backgroundColor: "#16A34A",
    width: 85,
    paddingVertical: 4,
    borderRadius: 999,
    alignItems: "center",
  },

  endMiniButton: {
    backgroundColor: "#DC2626",
    width: 85,
    paddingVertical: 4,
    borderRadius: 999,
    alignItems: "center",
  },

  scoreActionText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
  // Modern scoring screen overrides
  container: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 14,
    backgroundColor: "#0F172A",
  },
  customHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 7,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#334155",
    backgroundColor: "#1E293B",
  },
  homeText: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "900",
    marginTop: -3,
  },
  headerCenterWrap: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  liveTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: "900",
  },
  liveBadge: {
    backgroundColor: "#DC2626",
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  liveBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  screenSubtitle: {
    fontSize: 11,
    fontWeight: "800",
    marginTop: 2,
  },
  superOverLiveBanner: {
    width: "100%",
    borderRadius: 14,
    backgroundColor: "#4C1D95",
    borderWidth: 1,
    borderColor: "#A78BFA",
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 8,
    alignItems: "center",
  },
  superOverLiveTitle: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.7,
    textAlign: "center",
  },
  superOverLiveSubtitle: {
    color: "#DDD6FE",
    fontSize: 10,
    fontWeight: "800",
    marginTop: 2,
    textAlign: "center",
  },
  superOverPlayButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    backgroundColor: "#16A34A",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  superOverTeamActions: {
    width: "100%",
    marginTop: 18,
    gap: 10,
  },
  superOverTeamButton: {
    width: "100%",
    minHeight: 48,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  superOverTeamButtonText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },

  scorePanel: {
    backgroundColor: "#16A34A",
    borderRadius: 16,
    padding: 10,
    borderWidth: 0,
    marginBottom: 8,
  },
  scoreTeamsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  scoreTeamSide: {
    flex: 1,
  },
  scoreTeamSideRight: {
    flex: 1,
    alignItems: "flex-end",
  },
  battingTeamName: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  bowlingTeamName: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "right",
  },
  teamRoleText: {
    color: "#DCFCE7",
    fontSize: 10,
    fontWeight: "800",
    marginTop: 2,
  },
  scoreMainWrap: {
    alignItems: "center",
    paddingHorizontal: 10,
  },
  score: {
    color: "#FFFFFF",
    fontSize: 31,
    fontWeight: "900",
    lineHeight: 35,
  },
  overs: {
    color: "#DCFCE7",
    fontSize: 13,
    fontWeight: "900",
  },
  scoreStatsStrip: {
    marginTop: 9,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(15,23,42,0.12)",
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 7,
  },
  scoreStatItem: {
    flex: 1,
    alignItems: "center",
  },
  scoreStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  scoreStatLabel: {
    color: "#DCFCE7",
    fontSize: 9,
    fontWeight: "800",
  },
  scoreStatValue: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    marginTop: 1,
  },
  scoreStatValueYellow: {
    color: "#FACC15",
    fontSize: 14,
    fontWeight: "900",
    marginTop: 1,
  },
  scoreStatValueRed: {
    color: "#F87171",
    fontSize: 14,
    fontWeight: "900",
    marginTop: 1,
  },
  chaseInfoRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  chaseInfoText: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 9,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "900",
  },
  chaseInfoCard: {
    borderWidth: 1,
    borderRadius: 15,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  chaseInfoLabel: {
    fontSize: 9,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  chaseEquationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
  },
  chaseEquationText: {
    fontSize: 13,
    fontWeight: "900",
    marginHorizontal: 2,
  },
  chaseEquationValue: {
    color: "#16A34A",
    fontSize: 15,
    fontWeight: "900",
    marginHorizontal: 3,
  },
  chaseEquationAt: {
    color: "#FACC15",
    fontSize: 14,
    fontWeight: "900",
    marginHorizontal: 3,
  },
  freeHitBanner: {
    minHeight: 54,
    borderRadius: 15,
    marginBottom: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    backgroundColor: "#7C2D12",
    borderWidth: 1,
    borderColor: "#FB923C",
    flexDirection: "row",
    alignItems: "center",
  },
  freeHitBannerIcon: {
    fontSize: 24,
    marginRight: 10,
  },
  freeHitBannerTextWrap: {
    flex: 1,
  },
  freeHitBannerTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  freeHitBannerText: {
    color: "#FFEDD5",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 2,
  },
  tableCard: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 7,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  bowlerTableCard: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    borderColor: "#334155",
    marginBottom: 7,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  modernTableTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
  },
  modernTableEmoji: {
    fontSize: 15,
    marginRight: 6,
  },
  modernTableTitle: {
    fontSize: 13,
    fontWeight: "900",
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#334155",
    paddingBottom: 6,
    paddingHorizontal: 2,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#334155",
    paddingVertical: 6,
    paddingHorizontal: 2,
    alignItems: "center",
  },
  activeTableRow: {
    backgroundColor: "rgba(34, 197, 94, 0.08)",
    borderRadius: 10,
  },
  playerNameCell: {
    flex: 2.2,
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
  },
  strikerPill: {
    color: "#FFFFFF",
    backgroundColor: "#16A34A",
    borderRadius: 7,
    overflow: "hidden",
    paddingHorizontal: 5,
    paddingVertical: 1,
    fontSize: 8,
    fontWeight: "900",
    marginLeft: 4,
  },
  cellName: {
    flex: 2.2,
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 11,
  },
  cell: {
    flex: 0.7,
    color: "#FFFFFF",
    fontWeight: "800",
    textAlign: "center",
    fontSize: 11,
  },
  strongCell: {
    color: "#000000",
    fontWeight: "900",
  },
  bowlerCellName: {
    flex: 2,
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 11,
  },
  bowlerCell: {
    flex: 0.7,
    color: "#FFFFFF",
    fontWeight: "800",
    textAlign: "center",
    fontSize: 11,
  },
  headerText: {
    color: "#94A3B8",
    fontSize: 10,
    textTransform: "uppercase",
  },
  currentOverCard: {
    backgroundColor: "rgba(5, 46, 22, 0.95)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.48)",
    padding: 14,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  currentOverTitle: {
    color: "#86EFAC",
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 9,
  },
  currentOverBallsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    maxWidth: 235,
  },
  currentOverEmpty: {
    color: "#BBF7D0",
    fontSize: 12,
    fontWeight: "800",
  },
  currentBallChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#22C55E",
    alignItems: "center",
    justifyContent: "center",
  },
  currentBallText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  thisOverRunsBox: {
    alignItems: "flex-end",
    minWidth: 76,
  },
  thisOverLabel: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  thisOverRuns: {
    color: "#FACC15",
    fontSize: 18,
    fontWeight: "900",
    marginTop: 4,
  },
  scoringPadCard: {
    backgroundColor: "#1E293B",
    borderRadius: 14,
    padding: 8,
    marginBottom: 7,
    borderWidth: 1,
    borderColor: "#334155",
  },
  padSectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    marginBottom: 6,
  },
  padLine: {
    width: 62,
    height: 1,
    backgroundColor: "#CBD5E1",
  },
  padSectionTitle: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "900",
    marginHorizontal: 10,
  },
  runGrid: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 2,
  },
  runButton: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#334155",
  },
  fourRunButton: {
    backgroundColor: "#2563EB",
  },
  sixRunButton: {
    backgroundColor: "#16A34A",
  },
  runButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
  runButtonDisabled: {
    backgroundColor: "#334155",
    borderColor: "#475569",
    opacity: 0.42,
  },
  runButtonTextDisabled: {
    color: "#94A3B8",
  },
  deliveryGrid: {
    flexDirection: "row",
    flexWrap: "nowrap",
    gap: 4,
    marginBottom: 8,
  },
  deliveryButton: {
    flex: 1,
    minHeight: 40,
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#FACC15",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    paddingHorizontal: 4,
  },
  deliveryButtonActive: {
    backgroundColor: "#FACC15",
    borderColor: "#EAB308",
  },
  deliveryIcon: {
    fontSize: 14,
    marginRight: 2,
  },
  deliveryButtonText: {
    color: "#854D0E",
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: 12,
  },
  deliveryButtonTextActive: {
    color: "#111827",
  },
  wicketActionGrid: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 8,
  },
  wicketDeliveryButton: {
    flex: 1,
    minHeight: 42,
    backgroundColor: "#7F1D1D",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#991B1B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  wicketDeliveryButtonActive: {
    backgroundColor: "#FCA5A5",
    borderColor: "#EF4444",
  },
  wicketDeliveryIcon: {
    fontSize: 15,
    marginBottom: 2,
  },
  wicketDeliveryText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center",
  },
  quickActions: {
    width: "100%",
    backgroundColor: "#1E293B",
    borderRadius: 14,
    padding: 8,
    marginBottom: 7,
    flexDirection: "row",
    alignItems: "stretch",
    gap: 7,
    borderWidth: 1,
    borderColor: "#334155",
  },
  quickActionButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    backgroundColor: "#0F172A",
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#334155",
  },
  quickActionIcon: {
    fontSize: 16,
    marginBottom: 2,
  },
  quickActionText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  timelineCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    padding: 7,
    marginBottom: 7,
  },
  timelineHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 7,
  },
  timelineTitle: {
    color: "#111827",
    fontSize: 13,
    fontWeight: "900",
  },
  timelineTitleAccent: {
    color: "#FACC15",
  },
  timelineSeeAll: {
    color: "#111827",
    fontSize: 22,
    fontWeight: "900",
  },
  timelineArrowButton: {
    width: 30,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineBallWithDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  overDivider: {
    color: "#FACC15",
    fontSize: 24,
    fontWeight: "900",
    marginHorizontal: 2,
  },
  timelineWrap: {
    gap: 6,
    paddingRight: 10,
    alignItems: "center",
  },
  ballChip: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 7,
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 0,
  },
  ballChipText: {
    fontSize: 10,
    fontWeight: "900",
  },
  fourBallChip: {
    backgroundColor: "#2563EB",
  },
  sixBallChip: {
    backgroundColor: "#16A34A",
  },
  extraBallChip: {
    backgroundColor: "#FACC15",
  },
  wicketBallChip: {
    backgroundColor: "#DC2626",
  },
  inningsActions: {
    width: "100%",
    flexDirection: "row",
    gap: 8,
    marginTop: 0,
    marginBottom: 2,
    alignItems: "stretch",
  },
  scorecardActionButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 60,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingHorizontal: 3,
    paddingVertical: 5,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  partnershipActionButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 60,
    backgroundColor: "#FACC15",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#EAB308",
    flexDirection: "column",
    paddingHorizontal: 3,
    paddingVertical: 4,
  },
  partnershipIcon: {
    fontSize: 18,
    lineHeight: 21,
    marginBottom: 1,
    textAlign: "center",
    includeFontPadding: false,
  },
  partnershipTextBox: {
    width: "100%",
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  partnershipLabel: {
    width: "100%",
    color: "#0F172A",
    fontWeight: "900",
    fontSize: 9,
    lineHeight: 11,
    textAlign: "center",
    textTransform: "uppercase",
    includeFontPadding: false,
  },
  partnershipValue: {
    width: "100%",
    color: "#0F172A",
    fontWeight: "900",
    fontSize: 13,
    lineHeight: 15,
    marginTop: 0,
    textAlign: "center",
    includeFontPadding: false,
  },
  endInningsActionButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 60,
    backgroundColor: "#ea5050",
    borderRadius: 12,
    paddingHorizontal: 3,
    paddingVertical: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomActionIcon: {
    fontSize: 18,
    marginBottom: 3,
  },
  bottomActionLabel: {
    width: "100%",
    color: "#0F172A",
    fontWeight: "900",
    fontSize: 11,
    textAlign: "center",
    includeFontPadding: false,
  },
  endActionIcon: {
    fontSize: 18,
    marginBottom: 3,
  },
  endActionLabel: {
    width: "100%",
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 11,
    textAlign: "center",
    textTransform: "uppercase",
    includeFontPadding: false,
  },
  inningsActionText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 13,
  },
  freeHitModalNotice: {
    width: "100%",
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginBottom: 8,
    backgroundColor: "#7C2D12",
    borderWidth: 1,
    borderColor: "#FB923C",
  },
  freeHitModalNoticeText: {
    color: "#FFEDD5",
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  freeHitDecisionActions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginTop: 20,
  },
  freeHitDecisionButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  freeHitDecisionNoButton: {
    borderWidth: 1,
  },
  freeHitDecisionYesButton: {
    backgroundColor: "#EA580C",
  },
  freeHitDecisionNoText: {
    width: "100%",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  freeHitDecisionYesText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  disabledAction: {
    opacity: 0.55,
  },
});
