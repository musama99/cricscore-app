// Shared PDF report generator used by Match Summary and PDF Preview.
// Keep report changes here so both screens always export the same format.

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

export type InningsSnapshot = {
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

const oversFromBalls = (legalBalls: number) =>
  `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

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

const getExtrasBreakdown = (item: InningsSnapshot) => {
  let wides = 0,
    noBalls = 0,
    byes = 0,
    legByes = 0;
  item.balls.forEach((ball) => {
    if (ball.deliveryType === "wide" || ball.deliveryType === "wideWicket")
      wides += ball.extraRuns;
    if (ball.deliveryType === "noBall" || ball.deliveryType === "noBallWicket")
      noBalls += ball.extraRuns;
    if (ball.deliveryType === "bye") byes += ball.extraRuns;
    if (ball.deliveryType === "legBye") legByes += ball.extraRuns;
  });
  return { wides, noBalls, byes, legByes };
};

const getFallOfWickets = (item: InningsSnapshot) => {
  let score = 0,
    wickets = 0;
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
    if (!map[pair])
      map[pair] = { pair, runs: 0, balls: 0, team: item.battingTeam };
    map[pair].runs += ball.teamRuns;
    if (ball.isLegal) map[pair].balls += 1;
  });
  return Object.values(map).sort((a, b) => b.runs - a.runs);
};

const getHighestPartnership = (innings: InningsSnapshot[]) => {
  const all = innings.flatMap(getPartnershipsForInnings);
  return all.sort((a, b) => b.runs - a.runs)[0] || null;
};

const getPlayerOfMatch = (batters: BatterStat[], bowlers: BowlerStat[]) => {
  const top = batters[0],
    best = bowlers[0];
  if (!top && !best) return null;
  if (!best) return { name: top.name, detail: `${top.runs} (${top.balls})` };
  if (!top) return { name: best.name, detail: `${best.wickets}/${best.runs}` };
  return best.wickets * 25 - best.runs * 0.2 > top.runs
    ? { name: best.name, detail: `${best.wickets}/${best.runs}` }
    : { name: top.name, detail: `${top.runs} (${top.balls})` };
};

export function buildPdfReportHtml({
  matchName,
  resultMessage,
  firstInnings,
  secondInnings,
}: {
  matchName: string;
  resultMessage: string;
  firstInnings: InningsSnapshot | null;
  secondInnings: InningsSnapshot | null;
}) {
  const innings = [firstInnings, secondInnings].filter(
    Boolean,
  ) as InningsSnapshot[];
  const firstBatters = firstInnings ? getBattingStats(firstInnings) : [];
  const secondBatters = secondInnings ? getBattingStats(secondInnings) : [];
  const firstBowlers = firstInnings ? getBowlingStats(firstInnings) : [];
  const secondBowlers = secondInnings ? getBowlingStats(secondInnings) : [];
  const allBatters = [...firstBatters, ...secondBatters].sort(
    (a, b) => b.runs - a.runs,
  );
  const allBowlers = [...firstBowlers, ...secondBowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs,
  );
  const highestPartnership = getHighestPartnership(innings);
  const playerOfMatch = getPlayerOfMatch(allBatters, allBowlers);
  const isFullMatch = Boolean(firstInnings && secondInnings);
  const teamA = firstInnings?.battingTeam || "Team A";
  const teamB =
    firstInnings?.bowlingTeam || secondInnings?.battingTeam || "Team B";
  const reportResult =
    resultMessage || (isFullMatch ? "Match completed" : "Innings report");
  const firstScoreText = firstInnings
    ? `${firstInnings.totalRuns}/${firstInnings.totalWicketsDown}`
    : "-";
  const firstOversText = firstInnings?.oversDisplay || "-";
  const secondScoreText = secondInnings
    ? `${secondInnings.totalRuns}/${secondInnings.totalWicketsDown}`
    : "-";
  const secondOversText = secondInnings?.oversDisplay || "-";

  const batterTable = (
    batters: BatterStat[],
    heading = "🏏 Batting Scorecard",
  ) =>
    `<h3>${heading}</h3><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>${batters.length ? batters.map((b) => `<tr><td>${escapeHtml(b.name)}</td><td>${b.runs}</td><td>${b.balls}</td><td>${b.fours}</td><td>${b.sixes}</td><td>${strikeRate(b.runs, b.balls)}</td></tr>`).join("") : `<tr><td colspan="6">No batting data</td></tr>`}</tbody></table>`;

  const bowlerTable = (
    bowlers: BowlerStat[],
    heading = "🤾 Bowling Scorecard",
  ) =>
    `<h3>${heading}</h3><table><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr></thead><tbody>${bowlers.length ? bowlers.map((b) => `<tr><td>${escapeHtml(b.name)}</td><td>${oversFromBalls(b.legalBalls)}</td><td>${b.runs}</td><td>${b.wickets}</td><td>${economyRate(b.runs, b.legalBalls)}</td></tr>`).join("") : `<tr><td colspan="5">No bowling data</td></tr>`}</tbody></table>`;

  const extrasTable = (item: InningsSnapshot) => {
    const e = getExtrasBreakdown(item);
    return `<h3>➕ Extras</h3><table><thead><tr><th>Wides</th><th>No Balls</th><th>Byes</th><th>Leg Byes</th><th>Total</th></tr></thead><tbody><tr><td>${e.wides}</td><td>${e.noBalls}</td><td>${e.byes}</td><td>${e.legByes}</td><td><strong>${item.extras}</strong></td></tr></tbody></table>`;
  };

  const fowTable = (
    rows: ReturnType<typeof getFallOfWickets>,
    heading = "🎯 Fall of Wickets",
  ) =>
    `<h3>${heading}</h3><table><thead><tr><th>Wicket</th><th>Score</th><th>Batter</th><th>Over</th></tr></thead><tbody>${rows.length ? rows.map((w) => `<tr><td>${w.wicket}</td><td>${w.score}</td><td>${escapeHtml(w.player)}</td><td>${w.over}</td></tr>`).join("") : `<tr><td colspan="4">No wickets</td></tr>`}</tbody></table>`;

  const partnershipsTable = (
    rows: ReturnType<typeof getPartnershipsForInnings>,
    heading = "🤝 Partnerships",
  ) =>
    `<h3>${heading}</h3><table><thead><tr><th>Pair</th><th>Runs</th><th>Balls</th></tr></thead><tbody>${rows.length ? rows.map((x) => `<tr><td>${escapeHtml(x.pair)}</td><td>${x.runs}</td><td>${x.balls}</td></tr>`).join("") : `<tr><td colspan="3">No partnerships</td></tr>`}</tbody></table>`;

  const chunkItems = <T>(items: T[], size: number): T[][] => {
    const chunks: T[][] = [];

    for (let index = 0; index < items.length; index += size) {
      chunks.push(items.slice(index, index + size));
    }

    return chunks;
  };

  const continuationPage = (
    title: string,
    content: string,
    pageNumber: number,
  ) => `
    <section class="page innings-page continuation-page">
      <div class="section-title">🏏 ${title} (Cont.${pageNumber > 1 ? ` ${pageNumber}` : ""})</div>
      ${content}
      <div class="footer">CricScore © ${new Date().getFullYear()} · Usama Apps Studio</div>
    </section>
  `;

  const inningsPages = (
    item: InningsSnapshot,
    batters: BatterStat[],
    bowlers: BowlerStat[],
    title: string,
  ) => {
    const firstPageBatterLimit = 6;
    const firstPageBowlerLimit = 4;
    const firstBatters = batters.slice(0, firstPageBatterLimit);
    const firstBowlers = bowlers.slice(0, firstPageBowlerLimit);
    const remainingBatters = batters.slice(firstPageBatterLimit);
    const remainingBowlers = bowlers.slice(firstPageBowlerLimit);
    const fallOfWickets = getFallOfWickets(item);
    const partnerships = getPartnershipsForInnings(item);

    const needsContinuation =
      remainingBatters.length > 0 ||
      remainingBowlers.length > 0 ||
      fallOfWickets.length > 5 ||
      partnerships.length > 5;

    const firstPage = `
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
          <div class="mini-card"><span>📋 Overs</span><strong>${item.oversDisplay}</strong></div>
          <div class="mini-card"><span>📈 CRR</span><strong>${item.crr}</strong></div>
          <div class="mini-card"><span>➕ Extras</span><strong>${item.extras}</strong></div>
          <div class="mini-card"><span>🤾 Bowling Team</span><strong>${escapeHtml(item.bowlingTeam)}</strong></div>
        </div>
        ${batterTable(firstBatters)}
        ${bowlerTable(firstBowlers)}
        ${!needsContinuation ? extrasTable(item) : ""}
        ${!needsContinuation ? fowTable(fallOfWickets) : ""}
        ${!needsContinuation ? partnershipsTable(partnerships) : ""}
        <div class="footer">CricScore © ${new Date().getFullYear()} · Usama Apps Studio</div>
      </section>
    `;

    if (!needsContinuation) {
      return firstPage;
    }

    const continuationContents: string[] = [];

    chunkItems(remainingBatters, 14).forEach((rows) => {
      continuationContents.push(
        batterTable(rows, "🏏 Batting Scorecard (Continued)"),
      );
    });

    chunkItems(remainingBowlers, 12).forEach((rows) => {
      continuationContents.push(
        bowlerTable(rows, "🤾 Bowling Scorecard (Continued)"),
      );
    });

    const fowChunks = chunkItems(fallOfWickets, 10);
    const partnershipChunks = chunkItems(partnerships, 10);
    const firstFowChunk = fowChunks.shift() ?? [];
    const firstPartnershipChunk = partnershipChunks.shift() ?? [];

    continuationContents.push(
      `${extrasTable(item)}${fowTable(firstFowChunk)}${partnershipsTable(firstPartnershipChunk)}`,
    );

    fowChunks.forEach((rows) => {
      continuationContents.push(
        fowTable(rows, "🎯 Fall of Wickets (Continued)"),
      );
    });

    partnershipChunks.forEach((rows) => {
      continuationContents.push(
        partnershipsTable(rows, "🤝 Partnerships (Continued)"),
      );
    });

    return (
      firstPage +
      continuationContents
        .filter((content) => content.trim().length > 0)
        .map((content, index) => continuationPage(title, content, index + 1))
        .join("")
    );
  };

  const css = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
body {
margin: 0;
padding: 0;
background: #F1F5F9;
color: #0F172A;
font-family: Arial, Helvetica, "Noto Color Emoji", "Apple Color Emoji", sans-serif;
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
page-break-inside: avoid;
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
.cover .footer { color: #64748B; }
  `;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>${css}</style></head><body><section class="page cover"><div class="cover-top"><div class="cover-title-center"><div class="brand">Cric<span>Score</span></div><div class="brand-subtitle">Cricket Scorecard App</div><div class="cover-title-line"></div><div class="main-cover-heading">${isFullMatch ? "Match Report" : "Innings Report"}</div><div class="title-ornament">◆ ◆ ◆</div></div></div><div class="cover-report-card"><div class="match-name">${escapeHtml(matchName)}</div><div class="cover-score-row"><div class="cover-team-box"><div class="team-icon">🛡️</div><div class="cover-team-name">${escapeHtml(teamA)}</div><div class="cover-score">${firstScoreText}</div><div class="cover-overs">(${firstOversText} Overs)</div></div><div class="cover-vs">VS</div><div class="cover-team-box"><div class="team-icon">🛡️</div><div class="cover-team-name">${escapeHtml(teamB)}</div><div class="cover-score">${secondScoreText}</div><div class="cover-overs">${secondInnings ? `(${secondOversText} Overs)` : "2nd innings pending"}</div></div></div><div class="result-box"><div class="label">${isFullMatch ? "Result" : "Status"}</div><div class="result">${escapeHtml(reportResult)}</div></div><div class="cover-grid"><div class="summary-card"><div class="summary-icon">🏆</div><div><span>Player of the Match</span><strong>${isFullMatch ? escapeHtml(playerOfMatch?.name || "-") : "After match"}</strong></div></div><div class="summary-card"><div class="summary-icon">🏏</div><div><span>Top Batter</span><strong>${allBatters[0] ? `${escapeHtml(allBatters[0].name)} — ${allBatters[0].runs}` : "-"}</strong></div></div><div class="summary-card"><div class="summary-icon">🤾</div><div><span>Top Bowler</span><strong>${allBowlers[0] ? `${escapeHtml(allBowlers[0].name)} — ${allBowlers[0].wickets}/${allBowlers[0].runs}` : "-"}</strong></div></div><div class="summary-card"><div class="summary-icon">🤝</div><div><span>Best Partnership</span><strong>${highestPartnership ? `${escapeHtml(highestPartnership.pair)} — ${highestPartnership.runs}` : "-"}</strong></div></div></div></div><div class="footer">CricScore © ${new Date().getFullYear()} · Usama Apps Studio</div></section>${firstInnings ? inningsPages(firstInnings, firstBatters, firstBowlers, "1st Innings") : ""}${secondInnings ? inningsPages(secondInnings, secondBatters, secondBowlers, "2nd Innings") : ""}</body></html>`;
}
