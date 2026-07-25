import * as MediaLibrary from "expo-media-library";
import * as Print from "expo-print";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useMemo, useRef, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ViewShot from "react-native-view-shot";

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
    const parsed = JSON.parse(String(value));
    return parsed && Array.isArray(parsed.balls) ? parsed : null;
  } catch {
    return null;
  }
};

const oversFromBalls = (legalBalls: number) => {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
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
): { name: string; detail: string } | null => {
  const topBatter = batters[0];
  const bestBowler = bowlers[0];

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
  const params = useLocalSearchParams();
  const viewShotRef = useRef<any>(null);

  const [noticeVisible, setNoticeVisible] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");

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
  const playerOfMatch = useMemo(
    () => getPlayerOfMatch(allBatters, allBowlers),
    [allBatters, allBowlers],
  );

  const showNotice = (title: string, message: string) => {
    setNoticeTitle(title);
    setNoticeMessage(message);
    setNoticeVisible(true);
  };

  const captureSummaryImage = async () => {
    if (!viewShotRef.current?.capture) {
      throw new Error("Summary view is not ready yet.");
    }

    return viewShotRef.current.capture();
  };

  const shareSummaryImage = async () => {
    try {
      const uri = await captureSummaryImage();
      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        showNotice(
          "Sharing Unavailable",
          "Sharing is not available on this device.",
        );
        return;
      }

      await Sharing.shareAsync(uri, {
        dialogTitle: `${matchName} Summary`,
        mimeType: "image/png",
      });
    } catch {
      showNotice(
        "Share Failed",
        "Could not share the match summary image. Please try again.",
      );
    }
  };

  const saveSummaryImage = async () => {
    try {
      const permission = await MediaLibrary.requestPermissionsAsync(true, [
        "photo",
      ]);

      if (!permission.granted) {
        showNotice(
          "Permission Required",
          "Please allow photo permission to save the image.",
        );
        return;
      }

      const uri = await captureSummaryImage();
      await MediaLibrary.saveToLibraryAsync(uri);
      showNotice(
        "Image Saved",
        "Match summary image has been saved to your gallery.",
      );
    } catch {
      showNotice(
        "Save Failed",
        "Could not save the image. Please check photo/gallery permission and try again.",
      );
    }
  };

  const exportPdf = async () => {
    try {
      const escapeHtml = (value: unknown) =>
        String(value ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");

      const strikeRate = (runs: number, balls: number) =>
        balls === 0 ? "0.0" : ((runs / balls) * 100).toFixed(1);

      const economyRate = (runs: number, balls: number) =>
        balls === 0 ? "0.0" : ((runs / balls) * 6).toFixed(1);

      const teamA = firstInnings?.battingTeam || "Team A";
      const teamB =
        firstInnings?.bowlingTeam || secondInnings?.battingTeam || "Team B";

      const getExtrasBreakdown = (item: InningsSnapshot) => {
        let wides = 0;
        let noBalls = 0;
        let byes = 0;
        let legByes = 0;

        item.balls.forEach((ball) => {
          if (
            ball.deliveryType === "wide" ||
            ball.deliveryType === "wideWicket"
          ) {
            wides += ball.extraRuns;
          }

          if (
            ball.deliveryType === "noBall" ||
            ball.deliveryType === "noBallWicket"
          ) {
            noBalls += ball.extraRuns;
          }

          if (ball.deliveryType === "bye") byes += ball.extraRuns;
          if (ball.deliveryType === "legBye") legByes += ball.extraRuns;
        });

        return { wides, noBalls, byes, legByes };
      };

      const getFallOfWickets = (item: InningsSnapshot) => {
        let score = 0;
        let wickets = 0;

        return item.balls
          .map((ball, index) => {
            score += ball.teamRuns;

            if (!ball.isWicket) return null;

            wickets += 1;

            return {
              wicket: wickets,
              score,
              player: ball.dismissedPlayer || "Unknown",
              over: oversFromBalls(
                item.balls.slice(0, index + 1).filter((b) => b.isLegal).length,
              ),
            };
          })
          .filter(Boolean) as {
          wicket: number;
          score: number;
          player: string;
          over: string;
        }[];
      };

      const getPartnershipsForInnings = (item: InningsSnapshot) => {
        const map: Record<string, PartnershipStat> = {};

        item.balls.forEach((ball) => {
          if (!ball.striker || !ball.nonStriker) return;

          const pair = [ball.striker, ball.nonStriker].sort().join(" + ");

          if (!map[pair]) {
            map[pair] = {
              pair,
              runs: 0,
              balls: 0,
              team: item.battingTeam,
            };
          }

          map[pair].runs += ball.teamRuns;
          if (ball.isLegal) map[pair].balls += 1;
        });

        return Object.values(map).sort((a, b) => b.runs - a.runs);
      };

      const batterTable = (batters: BatterStat[]) => `
        <h3>🏏 Batting Scorecard</h3>
        <table>
          <thead>
            <tr>
              <th>Batter</th>
              <th>R</th>
              <th>B</th>
              <th>4s</th>
              <th>6s</th>
              <th>SR</th>
            </tr>
          </thead>
          <tbody>
            ${
              batters.length
                ? batters
                    .map(
                      (b) => `
                        <tr>
                          <td>${escapeHtml(b.name)}</td>
                          <td>${b.runs}</td>
                          <td>${b.balls}</td>
                          <td>${b.fours}</td>
                          <td>${b.sixes}</td>
                          <td>${strikeRate(b.runs, b.balls)}</td>
                        </tr>
                      `,
                    )
                    .join("")
                : `<tr><td colspan="6">No batting data</td></tr>`
            }
          </tbody>
        </table>
      `;

      const bowlerTable = (bowlers: BowlerStat[]) => `
        <h3>🤾 Bowling Scorecard</h3>
        <table>
          <thead>
            <tr>
              <th>Bowler</th>
              <th>O</th>
              <th>R</th>
              <th>W</th>
              <th>Econ</th>
            </tr>
          </thead>
          <tbody>
            ${
              bowlers.length
                ? bowlers
                    .map(
                      (b) => `
                        <tr>
                          <td>${escapeHtml(b.name)}</td>
                          <td>${oversFromBalls(b.legalBalls)}</td>
                          <td>${b.runs}</td>
                          <td>${b.wickets}</td>
                          <td>${economyRate(b.runs, b.legalBalls)}</td>
                        </tr>
                      `,
                    )
                    .join("")
                : `<tr><td colspan="5">No bowling data</td></tr>`
            }
          </tbody>
        </table>
      `;

      const extrasTable = (item: InningsSnapshot) => {
        const extras = getExtrasBreakdown(item);

        return `
          <h3>➕ Extras</h3>
          <table>
            <thead>
              <tr>
                <th>Wides</th>
                <th>No Balls</th>
                <th>Byes</th>
                <th>Leg Byes</th>
                <th>Total Extras</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${extras.wides}</td>
                <td>${extras.noBalls}</td>
                <td>${extras.byes}</td>
                <td>${extras.legByes}</td>
                <td><strong>${item.extras}</strong></td>
              </tr>
            </tbody>
          </table>
        `;
      };

      const fallOfWicketsTable = (item: InningsSnapshot) => {
        const fallOfWickets = getFallOfWickets(item);

        return `
          <h3>🎯 Fall of Wickets</h3>
          <table>
            <thead>
              <tr>
                <th>Wicket</th>
                <th>Score</th>
                <th>Batter</th>
                <th>Over</th>
              </tr>
            </thead>
            <tbody>
              ${
                fallOfWickets.length
                  ? fallOfWickets
                      .map(
                        (w) => `
                          <tr>
                            <td>${w.wicket}</td>
                            <td>${w.score}</td>
                            <td>${escapeHtml(w.player)}</td>
                            <td>${w.over}</td>
                          </tr>
                        `,
                      )
                      .join("")
                  : `<tr><td colspan="4">No wickets</td></tr>`
              }
            </tbody>
          </table>
        `;
      };

      const partnershipsTable = (item: InningsSnapshot) => {
        const partnerships = getPartnershipsForInnings(item);

        return `
          <h3>🤝 Partnerships</h3>
          <table>
            <thead>
              <tr>
                <th>Pair</th>
                <th>Runs</th>
                <th>Balls</th>
              </tr>
            </thead>
            <tbody>
              ${
                partnerships.length
                  ? partnerships
                      .map(
                        (p) => `
                          <tr>
                            <td>${escapeHtml(p.pair)}</td>
                            <td>${p.runs}</td>
                            <td>${p.balls}</td>
                          </tr>
                        `,
                      )
                      .join("")
                  : `<tr><td colspan="3">No partnerships</td></tr>`
              }
            </tbody>
          </table>
        `;
      };

      const inningsPages = (
        item: InningsSnapshot,
        batters: BatterStat[],
        bowlers: BowlerStat[],
        title: string,
      ) => {
        const needsContinuation =
          batters.length > 7 ||
          bowlers.length > 5 ||
          getFallOfWickets(item).length > 5 ||
          getPartnershipsForInnings(item).length > 5;

        const firstBattersChunk = needsContinuation
          ? batters.slice(0, 7)
          : batters;
        const firstBowlersChunk = needsContinuation
          ? bowlers.slice(0, 5)
          : bowlers;
        const remainingBatters = batters.slice(7);
        const remainingBowlers = bowlers.slice(5);

        return `
          <section class="page innings-page">
            <div class="section-title">🏏 ${title}</div>

            <div class="innings-score-card">
              <div>
                <div class="team-name">${escapeHtml(item.battingTeam)}</div>
                <div class="team-sub">Batting innings</div>
              </div>
              <div class="score-box">${item.totalRuns}/${item.totalWicketsDown}</div>
            </div>

            <div class="mini-grid">
              <div class="mini-card">
                <span>📋 Overs</span>
                <strong>${item.oversDisplay}</strong>
              </div>
              <div class="mini-card">
                <span>➕ Extras</span>
                <strong>${item.extras}</strong>
              </div>
              <div class="mini-card">
                <span>📈 CRR</span>
                <strong>${item.crr}</strong>
              </div>
              <div class="mini-card">
                <span>🤾 Bowling Team</span>
                <strong>${escapeHtml(item.bowlingTeam)}</strong>
              </div>
            </div>

            ${batterTable(firstBattersChunk)}
            ${bowlerTable(firstBowlersChunk)}

            ${!needsContinuation ? extrasTable(item) : ""}
            ${!needsContinuation ? fallOfWicketsTable(item) : ""}
            ${!needsContinuation ? partnershipsTable(item) : ""}

            <div class="footer">CricScore © 2026 · Usama Apps Studio</div>
          </section>

          ${
            needsContinuation
              ? `
                <section class="page innings-page">
                  <div class="section-title">${title} (Continued)</div>

                  <div class="innings-score-card compact-score-card">
                    <div>
                      <div class="team-name">${escapeHtml(item.battingTeam)}</div>
                      <div class="team-sub">Batting innings</div>
                    </div>
                    <div class="score-box">${item.totalRuns}/${item.totalWicketsDown}</div>
                  </div>

                  ${remainingBatters.length ? batterTable(remainingBatters) : ""}
                  ${remainingBowlers.length ? bowlerTable(remainingBowlers) : ""}
                  ${extrasTable(item)}
                  ${fallOfWicketsTable(item)}
                  ${partnershipsTable(item)}

                  <div class="footer">CricScore © 2026 · Usama Apps Studio</div>
                </section>
              `
              : ""
          }
        `;
      };

      const firstInningsHtml = firstInnings
        ? inningsPages(firstInnings, firstBatters, firstBowlers, "1st Innings")
        : "";

      const secondInningsHtml = secondInnings
        ? inningsPages(
            secondInnings,
            secondBatters,
            secondBowlers,
            "2nd Innings",
          )
        : "";

      const firstScoreText = firstInnings
        ? `${firstInnings.totalRuns}/${firstInnings.totalWicketsDown}`
        : "-";
      const firstOversText = firstInnings?.oversDisplay || "0.0";
      const secondScoreText = secondInnings
        ? `${secondInnings.totalRuns}/${secondInnings.totalWicketsDown}`
        : "-";
      const secondOversText = secondInnings?.oversDisplay || "0.0";

      const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: A4; margin: 0; }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            padding: 0;
            background: #F1F5F9;
            color: #0F172A;
            font-family: Arial, Helvetica, sans-serif;
          }
          .page {
            width: 210mm;
            height: 297mm;
            padding: 18mm 11mm 16mm;
            box-sizing: border-box;
            position: relative;
            page-break-after: always;
            background: #FFFFFF;
            overflow: hidden;
          }
          .page:last-child { page-break-after: auto; }
          .page::before {
            content: "";
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 7mm;
            background: linear-gradient(90deg, #16A34A, #22C55E, #0F766E);
          }
          .page::after {
            content: "";
            position: absolute;
            right: -38mm;
            bottom: -38mm;
            width: 92mm;
            height: 92mm;
            border-radius: 999px;
            background: rgba(34, 197, 94, 0.09);
          }
          .innings-page { padding-top: 20mm; }

          .cover {
            color: #0F172A;
            padding-top: 12mm;
            background:
              radial-gradient(circle at 14% 18%, rgba(34,197,94,0.10), transparent 24%),
              radial-gradient(circle at 86% 20%, rgba(22,163,74,0.10), transparent 24%),
              linear-gradient(180deg, #F8FAFC 0%, #FFFFFF 55%, #F8FAFC 100%);
          }
          .cover::before {
            display: none;
          }
          .cover::after {
            right: -24mm;
            bottom: -24mm;
            width: 84mm;
            height: 84mm;
            background: rgba(22, 163, 74, 0.08);
          }
          .cover-top {
            position: relative;
            z-index: 3;
            min-height: 50mm;
            box-sizing: border-box;
            color: #FFFFFF;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 10mm 12mm;
            margin: 0 0 11mm 0;
            border-radius: 24px;
            background:
              linear-gradient(120deg, rgba(34,197,94,0.12) 0 1px, transparent 1px 24px),
              radial-gradient(circle at 22% 50%, rgba(34,197,94,0.30), transparent 34%),
              radial-gradient(circle at 78% 38%, rgba(20,83,45,0.50), transparent 32%),
              linear-gradient(135deg, #020617 0%, #052E16 48%, #064E3B 100%);
            border: 1px solid rgba(134,239,172,0.32);
            box-shadow: 0 18px 38px rgba(2, 6, 23, 0.24);
            overflow: hidden;
          }
          .cover-top::before,
          .cover-top::after {
            content: "";
            position: absolute;
            top: 0;
            bottom: 0;
            width: 35%;
            z-index: 1;
            opacity: 0.95;
          }
          .cover-top::before {
            left: 0;
            background:
              linear-gradient(135deg, rgba(34,197,94,0.36), rgba(34,197,94,0.08) 48%, transparent 49%),
              linear-gradient(135deg, transparent 56%, rgba(187,247,208,0.38) 57%, transparent 59%);
            /* Mirrors the right-side decoration exactly */
            clip-path: polygon(0 0, 58% 0, 90% 100%, 0 100%);
          }
          .cover-top::after {
            right: 0;
            background:
              linear-gradient(225deg, rgba(34,197,94,0.36), rgba(34,197,94,0.08) 48%, transparent 49%),
              linear-gradient(225deg, transparent 56%, rgba(187,247,208,0.38) 57%, transparent 59%);
            clip-path: polygon(42% 0, 100% 0, 100% 100%, 10% 100%);
          }
          .cover-title-center {
            position: relative;
            z-index: 2;
            text-align: center;
            min-width: 0;
            width: 100%;
          }
          .cover-title-center::before,
          .cover-title-center::after {
            content: "";
            position: absolute;
            top: 50%;
            width: 23%;
            height: 1px;
            background: linear-gradient(90deg, transparent, rgba(187,247,208,0.72));
          }
          .cover-title-center::before { left: 0; }
          .cover-title-center::after { right: 0; transform: rotate(180deg); }
          .brand-row { display: none; }
          .logo { display: none; }
          .brand {
            font-size: 22px;
            font-weight: 900;
            letter-spacing: 4px;
            color: #22C55E;
            line-height: 1;
            text-transform: uppercase;
          }
          .brand span { color: #BBF7D0; }
          .brand-subtitle {
            margin-top: 5px;
            color: #D1FAE5;
            font-size: 8px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 2.2px;
          }
          .cover-title-line {
            height: 1px;
            margin: 12px auto 9px;
            width: 48%;
            background: linear-gradient(90deg, transparent, #22C55E, transparent);
          }
          .main-cover-heading {
            color: #FFFFFF;
            font-size: 34px;
            line-height: 1;
            font-weight: 900;
            letter-spacing: 2.5px;
            text-transform: uppercase;
            text-shadow: 0 5px 14px rgba(0,0,0,0.38);
            white-space: nowrap;
          }
          .title-ornament {
            color: #22C55E;
            font-size: 10px;
            margin-top: 9px;
            letter-spacing: 8px;
          }
          .cover-shield,
          .shield-ball,
          .cover-top-spacer,
          .generated-date {
            display: none;
          }
          .cover-report-card {
            position: relative;
            margin-top: 0;
            border-radius: 26px;
            padding: 20px 22px 22px;
            background: rgba(255,255,255,0.985);
            border: 1px solid #DCEFE3;
            box-shadow: 0 18px 42px rgba(15, 23, 42, 0.14);
            z-index: 2;
            overflow: hidden;
          }
          .cover-report-card::before {
            content: "";
            position: absolute;
            left: 0;
            top: 0;
            bottom: 0;
            width: 7px;
            background: linear-gradient(180deg, #16A34A, #22C55E);
          }
          .report-kicker {
            display: inline-block;
            background: #DCFCE7;
            color: #166534;
            padding: 7px 14px;
            border-radius: 999px;
            font-size: 10.5px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.7px;
          }
          .main-title { display: none; }
          .match-name {
            margin-top: 0;
            font-size: 22px;
            font-weight: 900;
            color: #166534;
            text-align: center;
          }
          .match-name::before {
            content: "Professional Cricket Report";
            display: block;
            width: max-content;
            margin: 0 auto 9px;
            background: #DCFCE7;
            color: #166534;
            padding: 7px 14px;
            border-radius: 999px;
            font-size: 10.5px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.7px;
          }
          .cover-score-row {
            margin-top: 20px;
            display: grid;
            grid-template-columns: 1fr 62px 1fr;
            gap: 13px;
            align-items: stretch;
          }
          .cover-team-box {
            border-radius: 20px;
            padding: 17px 14px;
            background: linear-gradient(180deg, #FFFFFF, #F8FAFC);
            border: 1px solid #E2E8F0;
            text-align: center;
            box-shadow: 0 8px 18px rgba(15, 23, 42, 0.05);
          }
          .cover-team-box.winner {
            border-color: #86EFAC;
            background: linear-gradient(180deg, #ECFDF5, #FFFFFF);
          }
          .team-icon {
            width: 44px;
            height: 44px;
            border-radius: 16px;
            background: linear-gradient(180deg, #DCFCE7, #FFFFFF);
            color: #16A34A;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 25px;
            margin: 0 auto 8px;
            border: 1px solid #BBF7D0;
          }
          .cover-team-name {
            font-size: 15px;
            font-weight: 900;
            color: #0F172A;
            text-transform: uppercase;
          }
          .cover-score {
            margin-top: 9px;
            font-size: 32px;
            font-weight: 900;
            color: #14532D;
            letter-spacing: -0.4px;
          }
          .cover-overs {
            margin-top: 3px;
            color: #64748B;
            font-size: 12px;
            font-weight: 800;
          }
          .cover-vs {
            align-self: center;
            width: 62px;
            height: 62px;
            border-radius: 999px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: linear-gradient(180deg, #FFFFFF, #F8FAFC);
            border: 1px solid #E2E8F0;
            box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12);
            color: #0F172A;
            font-size: 15px;
            font-weight: 900;
          }
          .result-box {
            margin-top: 18px;
            padding: 15px 18px;
            border-radius: 18px;
            background: linear-gradient(135deg, #052E16, #166534, #16A34A);
            border: 1px solid #86EFAC;
            text-align: center;
            box-shadow: 0 14px 30px rgba(22, 163, 74, 0.22);
          }
          .label {
            font-size: 10px;
            font-weight: 900;
            text-transform: uppercase;
            color: #BBF7D0;
            letter-spacing: 0.7px;
          }
          .result {
            margin-top: 6px;
            font-size: 20px;
            font-weight: 900;
            color: #FFFFFF;
          }
          .cover-stat-strip { display: none; }
          .cover-grid {
            margin-top: 18px;
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 10px;
          }
          .summary-card {
            display: grid;
            grid-template-columns: 42px 1fr;
            align-items: center;
            gap: 10px;
            background: #FFFFFF;
            color: #0F172A;
            border-radius: 18px;
            padding: 12px;
            border: 1px solid #E2E8F0;
            box-shadow: 0 8px 20px rgba(15, 23, 42, 0.06);
            min-height: 76px;
          }
          .summary-icon {
            width: 42px;
            height: 42px;
            border-radius: 15px;
            background: #ECFDF5;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 22px;
          }
          .summary-card span {
            display: block;
            font-size: 9px;
            font-weight: 900;
            color: #64748B;
            text-transform: uppercase;
            letter-spacing: 0.35px;
          }
          .summary-card strong {
            display: block;
            margin-top: 6px;
            font-size: 12.5px;
            line-height: 1.25;
            color: #0F172A;
          }

          .section-title {
            font-size: 24px;
            font-weight: 900;
            color: #0F172A;
            margin-bottom: 14px;
            letter-spacing: -0.4px;
          }
          .section-title::after {
            content: "";
            display: block;
            width: 42px;
            height: 4px;
            border-radius: 999px;
            background: #22C55E;
            margin-top: 7px;
          }
          .innings-score-card {
            background: linear-gradient(135deg, #064E3B, #16A34A);
            color: white;
            border-radius: 20px;
            padding: 16px 18px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            box-shadow: 0 14px 30px rgba(22, 163, 74, 0.22);
          }
          .compact-score-card { padding: 13px 16px; }
          .team-name { font-size: 22px; font-weight: 900; }
          .team-sub {
            color: #DCFCE7;
            font-size: 11px;
            font-weight: 900;
            margin-top: 4px;
            text-transform: uppercase;
            letter-spacing: 0.4px;
          }
          .score-box {
            background: rgba(2, 6, 23, 0.24);
            border: 1px solid rgba(255,255,255,0.20);
            border-radius: 16px;
            padding: 10px 16px;
            font-size: 28px;
            font-weight: 900;
          }
          .mini-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 9px;
            margin-top: 13px;
          }
          .mini-card {
            background: #F8FAFC;
            border: 1px solid #E2E8F0;
            border-radius: 14px;
            padding: 10px;
          }
          .mini-card span {
            display: block;
            color: #64748B;
            font-size: 9px;
            font-weight: 900;
            text-transform: uppercase;
          }
          .mini-card strong {
            display: block;
            color: #0F172A;
            font-size: 14px;
            margin-top: 5px;
          }
          h3 {
            color: #14532D;
            font-size: 15px;
            margin-top: 15px;
            margin-bottom: 7px;
            font-weight: 900;
          }
          table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            background: white;
            border: 1px solid #E2E8F0;
            border-radius: 14px;
            overflow: hidden;
            box-shadow: 0 8px 18px rgba(15, 23, 42, 0.04);
          }
          thead { display: table-header-group; }
          tr { page-break-inside: avoid; }
          th {
            background: #0F172A;
            color: white;
            padding: 8px 9px;
            font-size: 10px;
            text-align: left;
            text-transform: uppercase;
            letter-spacing: 0.3px;
          }
          th:not(:first-child), td:not(:first-child) { text-align: center; }
          td {
            border-bottom: 1px solid #E5E7EB;
            padding: 8px 9px;
            font-size: 10.5px;
            font-weight: 700;
            color: #0F172A;
          }
          tbody tr:nth-child(even) td { background: #F8FAFC; }
          tbody tr:last-child td { border-bottom: 0; }
          td strong { color: #14532D; font-weight: 900; }
          .footer {
            position: absolute;
            bottom: 7mm;
            left: 11mm;
            right: 11mm;
            text-align: center;
            color: #64748B;
            font-size: 9px;
            font-weight: 800;
            z-index: 2;
          }
          .cover .footer { color: #64748B; }        </style>
      </head>

      <body>
        <section class="page cover">
          <div class="cover-top">
            <div class="cover-title-center">
              <div class="brand">Cric<span>Score</span></div>
              <div class="brand-subtitle">Cricket Scorecard App</div>
              <div class="cover-title-line"></div>
              <div class="main-cover-heading">Match Report</div>
              <div class="title-ornament">◆ ◆ ◆</div>
            </div>
          </div>

          <div class="cover-report-card">
            <div class="match-name">${escapeHtml(matchName)}</div>

            <div class="cover-score-row">
              <div class="cover-team-box">
                <div class="team-icon">🛡️</div>
                <div class="cover-team-name">${escapeHtml(teamA)}</div>
                <div class="cover-score">${firstScoreText}</div>
                <div class="cover-overs">(${firstOversText} Overs)</div>
              </div>
              <div class="cover-vs">VS</div>
              <div class="cover-team-box">
                <div class="team-icon">🛡️</div>
                <div class="cover-team-name">${escapeHtml(teamB)}</div>
                <div class="cover-score">${secondScoreText}</div>
                <div class="cover-overs">${secondInnings ? `(${secondOversText} Overs)` : "2nd innings pending"}</div>
              </div>
            </div>

            <div class="result-box">
              <div class="label">Result</div>
              <div class="result">${escapeHtml(resultMessage)}</div>
            </div>

            <div class="cover-grid">
              <div class="summary-card"><div class="summary-icon">🏆</div><div><span>🏆 Player of the Match</span><strong>${escapeHtml(playerOfMatch?.name || "-")}</strong></div></div>
              <div class="summary-card"><div class="summary-icon">🏏</div><div><span>🏏 Top Batter</span><strong>${allBatters[0] ? `${escapeHtml(allBatters[0].name)} - ${allBatters[0].runs}` : "-"}</strong></div></div>
              <div class="summary-card"><div class="summary-icon">🤾</div><div><span>🤾 Top Bowler</span><strong>${allBowlers[0] ? `${escapeHtml(allBowlers[0].name)} - ${allBowlers[0].wickets}/${allBowlers[0].runs}` : "-"}</strong></div></div>
              <div class="summary-card"><div class="summary-icon">🤝</div><div><span>🤝 Highest Partnership</span><strong>${highestPartnership ? `${escapeHtml(highestPartnership.pair)} - ${highestPartnership.runs}` : "-"}</strong></div></div>
            </div>
          </div>

          <div class="footer">CricScore © 2026 · Usama Apps Studio</div>
        </section>

        ${firstInningsHtml}
        ${secondInningsHtml}
      </body>
      </html>
    `;

      const { uri } = await Print.printToFileAsync({ html });
      const safeName = matchName.replace(/[^a-zA-Z0-9_\-]/g, "_");
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const FS = require("expo-file-system/legacy");
      const destUri = `${FS.cacheDirectory}${safeName}_MatchReport.pdf`;
      await FS.moveAsync({ from: uri, to: destUri });
      await Sharing.shareAsync(destUri, {
        dialogTitle: `${safeName}_MatchReport.pdf`,
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
      });
    } catch {
      showNotice("Export Failed", "Unable to generate PDF. Please try again.");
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
        secondInningsData: JSON.stringify(secondInnings),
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
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.back()}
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
        contentContainerStyle={[
          styles.container,
          { backgroundColor: colors.background },
        ]}
      >
        <ViewShot
          ref={viewShotRef}
          options={{ format: "png", quality: 1, result: "tmpfile" }}
          style={[styles.captureWrap, { backgroundColor: colors.background }]}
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
            style={[styles.thirdButton, { backgroundColor: colors.primary }]}
            onPress={shareSummaryImage}
          >
            <Text
              style={styles.thirdButtonText}
              numberOfLines={1}
              allowFontScaling={false}
            >
              📤 Share
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.thirdButton, { backgroundColor: colors.primary }]}
            onPress={saveSummaryImage}
          >
            <Text
              style={styles.thirdButtonText}
              numberOfLines={1}
              allowFontScaling={false}
            >
              💾 Save
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.thirdButton, { backgroundColor: "#DC2626" }]}
            onPress={exportPdf}
          >
            <Text
              style={styles.thirdButtonText}
              numberOfLines={1}
              allowFontScaling={false}
            >
              📄 PDF
            </Text>
          </TouchableOpacity>
        </View>

        {/* Row 2: Match Poster (full width, highlighted) */}
        {firstInnings && secondInnings ? (
          <TouchableOpacity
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
            style={[styles.halfButton, { backgroundColor: "#D97706" }]}
            onPress={goToFullScorecard}
          >
            <Text
              style={styles.primaryButtonText}
              numberOfLines={1}
              allowFontScaling={false}
            >
              📊 Scorecard
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.halfButton, { backgroundColor: "#0284C7" }]}
            onPress={() => router.replace("/home")}
          >
            <Text
              style={styles.primaryButtonText}
              numberOfLines={1}
              allowFontScaling={false}
            >
              🏠 Home
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={noticeVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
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
            <TouchableOpacity
              style={[styles.modalButton, { backgroundColor: colors.primary }]}
              onPress={() => setNoticeVisible(false)}
            >
              <Text style={styles.modalButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function InningsSummaryCard({
  innings,
  batters,
  bowlers,
  colors,
  isDark,
}: {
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
        <Text style={styles.inningsTitle} numberOfLines={1}>
          {innings.battingTeam}
        </Text>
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
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  thirdButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  thirdButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  secondActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  halfButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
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
    color: "#FFFFFF",
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "900",
    textAlign: "center",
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
