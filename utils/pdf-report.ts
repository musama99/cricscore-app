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
  wicketHelper?: string;
  nextStriker?: string;
  nextNonStriker?: string;
  label: string;
};

type RetiredPlayer = {
  name: string;
  reason: "Injury" | "Illness" | "Retired Hurt";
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
  retiredPlayers?: RetiredPlayer[];
  superOverRounds?: SuperOverRound[];
};

export type SuperOverRound = {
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
  dismissal: string;
  isNotOut: boolean;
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
    if (!stats[name])
      stats[name] = {
        name,
        team: innings.battingTeam,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        dismissal: "not out",
        isNotOut: true,
      };
  };
  innings.balls.forEach((ball) => {
    ensureBatter(ball.striker);
    ensureBatter(ball.nonStriker);
    ensureBatter(ball.dismissedPlayer);

    if (ball.striker) {
      stats[ball.striker].runs += ball.batterRuns;
      const countsAsBall =
        ball.isLegal ||
        ((ball.deliveryType === "noBall" ||
          ball.deliveryType === "noBallWicket") &&
          ball.batterRuns > 0);
      if (countsAsBall) stats[ball.striker].balls += 1;
      if (ball.batterRuns === 4) stats[ball.striker].fours += 1;
      if (ball.batterRuns === 6) stats[ball.striker].sixes += 1;
    }

    if (ball.isWicket && ball.dismissedPlayer) {
      stats[ball.dismissedPlayer].dismissal = formatDismissal(ball);
      stats[ball.dismissedPlayer].isNotOut = false;
    }
  });

  const batters = Object.values(stats).map((batter) => {
    const retired = innings.retiredPlayers?.find(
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

  // Preserve the order batters first appeared at the crease.
  return batters;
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
  // Preserve the order bowlers first entered the attack.
  return Object.values(stats);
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
  if (item.balls.length === 0) return [] as PartnershipStat[];

  const normalizeName = (name?: string) => name?.trim() || "";
  const makePairKey = (playerA?: string, playerB?: string) =>
    [normalizeName(playerA), normalizeName(playerB)].sort().join("|");

  const result: PartnershipStat[] = [];

  let currentPlayerOne = normalizeName(item.balls[0].striker) || "Batter 1";
  let currentPlayerTwo = normalizeName(item.balls[0].nonStriker) || "Batter 2";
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
      pair: `${currentPlayerOne} + ${currentPlayerTwo}`,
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
      team: item.battingTeam,
    });
  };

  item.balls.forEach((ball) => {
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

  // Do not sort: this array is the actual partnership sequence.
  return result;
};

const getHighestPartnership = (innings: InningsSnapshot[]) => {
  const all = innings.flatMap(getPartnershipsForInnings);
  return all.sort((a, b) => b.runs - a.runs)[0] || null;
};

const getPlayerOfMatch = (
  batters: BatterStat[],
  bowlers: BowlerStat[],
  winningTeam: string | null,
) => {
  if (!winningTeam) return null;

  const normalizedWinner = winningTeam.trim().toLowerCase();
  const winningBatters = batters.filter(
    (batter) => batter.team?.trim().toLowerCase() === normalizedWinner,
  );
  const winningBowlers = bowlers.filter(
    (bowler) => bowler.team?.trim().toLowerCase() === normalizedWinner,
  );

  const top = winningBatters[0];
  const best = winningBowlers[0];

  if (!top && !best) return null;
  if (!best) return { name: top.name, detail: `${top.runs} (${top.balls})` };
  if (!top) return { name: best.name, detail: `${best.wickets}/${best.runs}` };

  return best.wickets * 25 - best.runs * 0.2 > top.runs
    ? { name: best.name, detail: `${best.wickets}/${best.runs}` }
    : { name: top.name, detail: `${top.runs} (${top.balls})` };
};

type OverChartPoint = {
  over: number;
  label: string;
  runs: number;
  wickets: number;
  cumulativeRuns: number;
  cumulativeWickets: number;
};

const getOverChartData = (innings: InningsSnapshot): OverChartPoint[] => {
  const points: OverChartPoint[] = [];
  let legalBalls = 0;
  let cumulativeRuns = 0;
  let cumulativeWickets = 0;
  let currentOver = 0;
  let currentRuns = 0;
  let currentWickets = 0;
  let hasCurrentOver = false;

  const finishCurrentOver = () => {
    if (!hasCurrentOver || currentOver <= 0) return;

    points.push({
      over: currentOver,
      label: String(currentOver),
      runs: currentRuns,
      wickets: currentWickets,
      cumulativeRuns,
      cumulativeWickets,
    });

    currentRuns = 0;
    currentWickets = 0;
    hasCurrentOver = false;
  };

  innings.balls.forEach((ball) => {
    const ballOver = Math.floor(legalBalls / 6) + 1;

    if (hasCurrentOver && ballOver !== currentOver) {
      finishCurrentOver();
    }

    if (!hasCurrentOver) {
      currentOver = ballOver;
      currentRuns = 0;
      currentWickets = 0;
      hasCurrentOver = true;
    }

    currentRuns += ball.teamRuns;
    cumulativeRuns += ball.teamRuns;

    if (ball.isWicket) {
      currentWickets += 1;
      cumulativeWickets += 1;
    }

    if (ball.isLegal) {
      legalBalls += 1;

      if (legalBalls % 6 === 0) {
        finishCurrentOver();
      }
    }
  });

  finishCurrentOver();

  return points;
};

const getChartMaximum = (value: number, minimum: number) => {
  const safeValue = Math.max(value, minimum);
  const step = safeValue <= 20 ? 5 : safeValue <= 50 ? 10 : 20;
  return Math.ceil(safeValue / step) * step;
};

const shouldShowChartLabel = (index: number, total: number) => {
  if (total <= 10) return true;

  const interval = Math.ceil(total / 10);
  return index === 0 || index === total - 1 || index % interval === 0;
};

const renderEmptyChart = (message: string) =>
  `<div class="chart-empty">${escapeHtml(message)}</div>`;

const renderRunsByOverChart = (points: OverChartPoint[]) => {
  if (points.length === 0) {
    return `
      <div class="chart-card">
        <div class="chart-title">Runs by Over</div>
        <div class="chart-subtitle">Runs scored in each over</div>
        ${renderEmptyChart("No over data available")}
      </div>
    `;
  }

  const width = 660;
  const height = 210;
  const paddingLeft = 42;
  const paddingRight = 14;
  const paddingTop = 22;
  const paddingBottom = 34;
  const plotWidth = width - paddingLeft - paddingRight;
  const plotHeight = height - paddingTop - paddingBottom;
  const baselineY = height - paddingBottom;
  const maximumRuns = Math.max(...points.map((point) => point.runs), 1);
  const yMaximum = getChartMaximum(maximumRuns, 6);
  const ticks = [0, Math.ceil(yMaximum / 2), yMaximum];
  const cellWidth = plotWidth / Math.max(points.length, 1);
  const barWidth = Math.max(2.5, Math.min(25, cellWidth * 0.58));

  const grid = ticks
    .map((tick) => {
      const y = baselineY - (tick / yMaximum) * plotHeight;

      return `
        <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" class="chart-grid-line"/>
        <text x="${paddingLeft - 8}" y="${y + 4}" class="chart-axis-text" text-anchor="end">${tick}</text>
      `;
    })
    .join("");

  const bars = points
    .map((point, index) => {
      const x =
        paddingLeft +
        index * cellWidth +
        Math.max((cellWidth - barWidth) / 2, 0);
      const barHeight = Math.max(2, (point.runs / yMaximum) * plotHeight);
      const y = baselineY - barHeight;
      const wicketY = Math.max(paddingTop + 8, y - 10);
      const showLabel = shouldShowChartLabel(index, points.length);
      const showRuns =
        points.length <= 20 || point.runs === maximumRuns || point.wickets > 0;
      const runLabelY =
        point.wickets > 0 && barHeight > 22
          ? y + Math.min(barHeight - 6, 15)
          : Math.max(paddingTop + 9, y - 4);

      return `
        <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="${Math.min(4, barWidth / 2)}" class="chart-bar"/>
        ${
          showRuns
            ? `<text x="${x + barWidth / 2}" y="${runLabelY}" class="chart-value-text" text-anchor="middle">${point.runs}</text>`
            : ""
        }
        ${
          point.wickets > 0
            ? `<circle cx="${x + barWidth / 2}" cy="${wicketY}" r="6" class="chart-wicket"/>
               <text x="${x + barWidth / 2}" y="${wicketY + 3}" class="chart-wicket-text" text-anchor="middle">${point.wickets > 1 ? point.wickets : "W"}</text>`
            : ""
        }
        ${
          showLabel
            ? `<text x="${x + barWidth / 2}" y="${height - 11}" class="chart-axis-text" text-anchor="middle">${point.label}</text>`
            : ""
        }
      `;
    })
    .join("");

  return `
    <div class="chart-card">
      <div class="chart-title">Runs by Over</div>
      <div class="chart-subtitle">Runs scored in each over</div>
      <svg class="report-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Runs by over chart">
        ${grid}
        <line x1="${paddingLeft}" y1="${paddingTop}" x2="${paddingLeft}" y2="${baselineY}" class="chart-axis-line"/>
        <line x1="${paddingLeft}" y1="${baselineY}" x2="${width - paddingRight}" y2="${baselineY}" class="chart-axis-line"/>
        ${bars}
        <text x="${width / 2}" y="${height - 1}" class="chart-axis-title" text-anchor="middle">Over</text>
      </svg>
    </div>
  `;
};

const renderScoreProgressionChart = (points: OverChartPoint[]) => {
  if (points.length === 0) {
    return `
      <div class="chart-card">
        <div class="chart-title">Score Progression</div>
        <div class="chart-subtitle">Cumulative score after each over</div>
        ${renderEmptyChart("No score progression available")}
      </div>
    `;
  }

  const width = 660;
  const height = 210;
  const paddingLeft = 42;
  const paddingRight = 14;
  const paddingTop = 22;
  const paddingBottom = 34;
  const plotWidth = width - paddingLeft - paddingRight;
  const plotHeight = height - paddingTop - paddingBottom;
  const baselineY = height - paddingBottom;
  const maximumRuns = Math.max(
    ...points.map((point) => point.cumulativeRuns),
    1,
  );
  const yMaximum = getChartMaximum(maximumRuns, 10);
  const ticks = [0, Math.ceil(yMaximum / 2), yMaximum];
  const gap =
    points.length <= 1 ? 0 : plotWidth / Math.max(points.length - 1, 1);
  const getX = (index: number) =>
    points.length <= 1
      ? paddingLeft + plotWidth / 2
      : paddingLeft + index * gap;

  const grid = ticks
    .map((tick) => {
      const y = baselineY - (tick / yMaximum) * plotHeight;

      return `
        <line x1="${paddingLeft}" y1="${y}" x2="${width - paddingRight}" y2="${y}" class="chart-grid-line"/>
        <text x="${paddingLeft - 8}" y="${y + 4}" class="chart-axis-text" text-anchor="end">${tick}</text>
      `;
    })
    .join("");

  const polyline = points
    .map((point, index) => {
      const x = getX(index);
      const y = baselineY - (point.cumulativeRuns / yMaximum) * plotHeight;
      return `${x},${y}`;
    })
    .join(" ");

  const pointMarkup = points
    .map((point, index) => {
      const x = getX(index);
      const y = baselineY - (point.cumulativeRuns / yMaximum) * plotHeight;
      const showLabel = shouldShowChartLabel(index, points.length);
      const showScore =
        points.length <= 14 || index === points.length - 1 || point.wickets > 0;
      const scoreY = Math.max(paddingTop + 9, y - 8);

      return `
        <circle cx="${x}" cy="${y}" r="4" class="chart-point"/>
        ${
          showScore
            ? `<text x="${x}" y="${scoreY}" class="chart-value-text" text-anchor="middle">${point.cumulativeRuns}</text>`
            : ""
        }
        ${
          point.wickets > 0
            ? `<circle cx="${x}" cy="${Math.min(baselineY - 7, y + 14)}" r="6" class="chart-wicket"/>
               <text x="${x}" y="${Math.min(baselineY - 4, y + 17)}" class="chart-wicket-text" text-anchor="middle">${point.wickets > 1 ? point.wickets : "W"}</text>`
            : ""
        }
        ${
          showLabel
            ? `<text x="${x}" y="${height - 11}" class="chart-axis-text" text-anchor="middle">${point.label}</text>`
            : ""
        }
      `;
    })
    .join("");

  return `
    <div class="chart-card">
      <div class="chart-title">Score Progression</div>
      <div class="chart-subtitle">Cumulative score after each over</div>
      <svg class="report-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Score progression chart">
        ${grid}
        <line x1="${paddingLeft}" y1="${paddingTop}" x2="${paddingLeft}" y2="${baselineY}" class="chart-axis-line"/>
        <line x1="${paddingLeft}" y1="${baselineY}" x2="${width - paddingRight}" y2="${baselineY}" class="chart-axis-line"/>
        <polyline points="${polyline}" class="chart-line"/>
        ${pointMarkup}
        <text x="${width / 2}" y="${height - 1}" class="chart-axis-title" text-anchor="middle">Over</text>
      </svg>
    </div>
  `;
};

const renderInningsCharts = (innings: InningsSnapshot) => {
  const points = getOverChartData(innings);

  return `
    <div class="charts-heading">
      <div>
        <h3>📊 Innings Graphs</h3>
        <p>Over-by-over scoring and cumulative match progression</p>
      </div>
      <div class="chart-legend">
        <span><i class="legend-runs"></i> Runs</span>
        <span><i class="legend-wickets"></i> Wickets</span>
      </div>
    </div>
    <div class="charts-grid">
      ${renderRunsByOverChart(points)}
      ${renderScoreProgressionChart(points)}
    </div>
  `;
};

export function buildPdfReportHtml({
  matchName,
  resultMessage,
  firstInnings,
  secondInnings,
  superOverRounds,
}: {
  matchName: string;
  resultMessage: string;
  firstInnings: InningsSnapshot | null;
  secondInnings: InningsSnapshot | null;
  superOverRounds?: SuperOverRound[];
}) {
  const innings = [firstInnings, secondInnings].filter(
    Boolean,
  ) as InningsSnapshot[];
  const resolvedSuperOverRounds =
    superOverRounds && superOverRounds.length > 0
      ? superOverRounds
      : secondInnings?.superOverRounds || [];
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
  const winningTeam = getWinningTeam(
    resultMessage,
    [firstInnings, secondInnings],
    resolvedSuperOverRounds,
  );
  const playerOfMatch = getPlayerOfMatch(allBatters, allBowlers, winningTeam);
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
    `<h3>${heading}</h3><table class="batting-table"><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>${batters.length ? batters.map((b) => `<tr><td><div class="batter-name">${escapeHtml(b.name)}</div><div class="dismissal-text">${escapeHtml(b.dismissal)}</div></td><td>${b.runs}</td><td>${b.balls}</td><td>${b.fours}</td><td>${b.sixes}</td><td>${strikeRate(b.runs, b.balls)}</td></tr>`).join("") : `<tr><td colspan="6">No batting data</td></tr>`}</tbody></table>`;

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
  ) => {
    if (rows.length === 0) {
      return `<h3>${heading}</h3><div class="partnership-empty">No partnership data</div>`;
    }

    return `
      <h3>${heading}</h3>
      <div class="partnership-list">
        ${rows
          .map((row, index) => {
            const contributionRuns = row.playerOneRuns + row.playerTwoRuns;
            const playerOnePercent =
              contributionRuns > 0
                ? (row.playerOneRuns / contributionRuns) * 100
                : 50;
            const playerTwoPercent =
              contributionRuns > 0
                ? (row.playerTwoRuns / contributionRuns) * 100
                : 50;

            return `
              <div class="partnership-row">
                <div class="partnership-meta">
                  <span>Partnership ${index + 1}</span>
                  <span>${escapeHtml(row.endedBy)}</span>
                </div>

                <div class="partnership-main">
                  <div class="partnership-player">
                    <div class="partnership-player-name">${escapeHtml(row.playerOne)}</div>
                    <div class="partnership-player-stat">
                      ${row.playerOneRuns} <span>(${row.playerOneBalls})</span>
                    </div>
                  </div>

                  <div class="partnership-total">
                    <strong>${row.runs}</strong>
                    <span>${row.balls} balls</span>
                  </div>

                  <div class="partnership-player partnership-player-right">
                    <div class="partnership-player-name">${escapeHtml(row.playerTwo)}</div>
                    <div class="partnership-player-stat">
                      ${row.playerTwoRuns} <span>(${row.playerTwoBalls})</span>
                    </div>
                  </div>
                </div>

                <div class="partnership-bar">
                  <div class="partnership-bar-left" style="width:${playerOnePercent}%"></div>
                  <div class="partnership-bar-right" style="width:${playerTwoPercent}%"></div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  };

  // Keep each innings in one continuous document flow. The print engine
  // paginates table rows naturally and repeats table headers on new pages,
  // preserving the order: batting, bowling, extras, wickets, partnerships.
  const inningsPages = (
    item: InningsSnapshot,
    batters: BatterStat[],
    bowlers: BowlerStat[],
    title: string,
    includeCharts = true,
  ) => {
    const fallOfWickets = getFallOfWickets(item);
    const partnerships = getPartnershipsForInnings(item);

    return `
      <section class="innings-report">
        <div class="innings-intro">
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
        </div>
        ${
          includeCharts
            ? `<div class="report-block charts-block">${renderInningsCharts(item)}</div>`
            : ""
        }
        <div class="report-block batting-block">${batterTable(batters)}</div>
        <div class="report-block bowling-block">${bowlerTable(bowlers)}</div>
        <div class="report-block extras-block">${extrasTable(item)}</div>
        <div class="report-block fow-block">${fowTable(fallOfWickets)}</div>
        <div class="report-block partnerships-block">${partnershipsTable(partnerships)}</div>
      </section>
    `;
  };

  const superOverPages = resolvedSuperOverRounds
    .map((round) => {
      const firstSuperBatters = getBattingStats(round.firstInnings);
      const firstSuperBowlers = getBowlingStats(round.firstInnings);
      const secondSuperBatters = getBattingStats(round.secondInnings);
      const secondSuperBowlers = getBowlingStats(round.secondInnings);

      return `
        <section class="super-over-summary">
          <div class="super-over-heading">⚡ Super Over · Round ${round.round}</div>
          <div class="super-over-result">${escapeHtml(round.result)}</div>
          <div class="super-over-score-row">
            <div class="super-over-score-card">
              <span>1st Innings</span>
              <strong>${escapeHtml(round.firstInnings.battingTeam)}</strong>
              <b>${round.firstInnings.totalRuns}/${round.firstInnings.totalWicketsDown}</b>
              <small>${round.firstInnings.oversDisplay} overs</small>
            </div>
            <div class="super-over-score-card">
              <span>Chase</span>
              <strong>${escapeHtml(round.secondInnings.battingTeam)}</strong>
              <b>${round.secondInnings.totalRuns}/${round.secondInnings.totalWicketsDown}</b>
              <small>${round.secondInnings.oversDisplay} overs</small>
            </div>
          </div>
        </section>
        ${inningsPages(
          round.firstInnings,
          firstSuperBatters,
          firstSuperBowlers,
          `Super Over ${round.round} · 1st Innings`,
          false,
        )}
        ${inningsPages(
          round.secondInnings,
          secondSuperBatters,
          secondSuperBowlers,
          `Super Over ${round.round} · Chase`,
          false,
        )}
      `;
    })
    .join("");

  const css = `
@page { size: A4; margin: 12mm 11mm 15mm; }
* { box-sizing: border-box; }
html, body {
margin: 0;
padding: 0;
background: #FFFFFF;
color: #0F172A;
font-family: Arial, Helvetica, "Noto Color Emoji", "Apple Color Emoji", sans-serif;
-webkit-print-color-adjust: exact;
print-color-adjust: exact;
}
body::before {
content: "";
position: fixed;
top: -12mm;
left: -11mm;
right: -11mm;
height: 7mm;
background: linear-gradient(90deg, #16A34A, #22C55E, #0F766E);
z-index: 0;
}
body::after {
content: "";
position: fixed;
right: -43mm;
bottom: -49mm;
width: 92mm;
height: 92mm;
border-radius: 999px;
background: rgba(34, 197, 94, 0.09);
z-index: 0;
}
.page {
position: relative;
min-height: 270mm;
page-break-after: always;
break-after: page;
background: #FFFFFF;
z-index: 1;
}
.page:last-child { page-break-after: auto; break-after: auto; }
.innings-report {
position: relative;
z-index: 1;
page-break-before: always;
break-before: page;
}
.innings-report + .innings-report {
page-break-before: always;
break-before: page;
}
.innings-intro {
break-inside: avoid;
page-break-inside: avoid;
margin-bottom: 10px;
}
.report-block {
margin-top: 12px;
break-inside: auto;
page-break-inside: auto;
}
.print-footer {
position: fixed;
left: 0;
right: 0;
bottom: 1mm;
height: 5mm;
display: flex;
align-items: flex-end;
justify-content: center;
text-align: center;
font-size: 8px;
line-height: 1;
font-weight: 800;
color: #64748B;
background: #FFFFFF;
z-index: 20;
}

.cover {
color: #0F172A;
padding-top: 0;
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
margin-top: 0;
margin-bottom: 7px;
font-weight: 900;
break-after: avoid;
page-break-after: avoid;
}
table {
width: 100%;
table-layout: fixed;
break-inside: auto;
page-break-inside: auto;
border-collapse: collapse;
background: white;
border: 1px solid #E2E8F0;
box-shadow: 0 8px 18px rgba(15, 23, 42, 0.04);
}
thead { display: table-header-group; }
tfoot { display: table-footer-group; }
tr {
break-inside: avoid;
page-break-inside: avoid;
}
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

.batting-table th:first-child,
.batting-table td:first-child {
width: 38%;
}
.batter-name {
font-size: 10.5px;
font-weight: 900;
color: #0F172A;
line-height: 1.25;
overflow-wrap: anywhere;
}
.dismissal-text {
margin-top: 2px;
font-size: 8.5px;
font-weight: 700;
line-height: 1.25;
color: #64748B;
overflow-wrap: anywhere;
}

.partnership-list {
width: 100%;
background: #FFFFFF;
border: 1px solid #E2E8F0;
border-radius: 14px;
overflow: hidden;
box-shadow: 0 8px 18px rgba(15, 23, 42, 0.04);
}
.partnership-row {
padding: 9px 12px 10px;
border-bottom: 1px solid #E5E7EB;
break-inside: avoid;
page-break-inside: avoid;
}
.partnership-row:nth-child(even) { background: #F8FAFC; }
.partnership-row:last-child { border-bottom: 0; }
.partnership-meta {
display: flex;
justify-content: space-between;
align-items: center;
gap: 10px;
margin-bottom: 5px;
font-size: 7px;
line-height: 1.2;
font-weight: 900;
text-transform: uppercase;
letter-spacing: 0.3px;
color: #64748B;
}
.partnership-main {
display: grid;
grid-template-columns: minmax(0, 1fr) 72px minmax(0, 1fr);
align-items: center;
gap: 10px;
}
.partnership-player { min-width: 0; text-align: left; }
.partnership-player-right { text-align: right; }
.partnership-player-name {
font-size: 10.5px;
line-height: 1.2;
font-weight: 900;
color: #0F172A;
overflow-wrap: anywhere;
}
.partnership-player-stat {
margin-top: 3px;
font-size: 10px;
line-height: 1.2;
font-weight: 900;
color: #166534;
}
.partnership-player-stat span {
font-size: 8.5px;
font-weight: 800;
color: #64748B;
}
.partnership-total { text-align: center; min-width: 0; }
.partnership-total strong {
display: block;
font-size: 21px;
line-height: 1;
font-weight: 900;
color: #0F172A;
}
.partnership-total span {
display: block;
margin-top: 3px;
font-size: 7.5px;
line-height: 1.1;
font-weight: 900;
text-transform: uppercase;
color: #64748B;
}
.partnership-bar {
display: flex;
width: 58%;
height: 6px;
margin: 7px auto 0;
overflow: hidden;
border-radius: 999px;
background: #E2E8F0;
}
.partnership-bar-left { height: 100%; background: #16A34A; }
.partnership-bar-right { height: 100%; background: #86EFAC; }
.partnership-empty {
padding: 14px;
border: 1px dashed #CBD5E1;
border-radius: 12px;
background: #F8FAFC;
color: #64748B;
font-size: 10px;
font-weight: 800;
text-align: center;
}

.charts-block {
margin-top: 14px;
break-inside: avoid;
page-break-inside: avoid;
}
.charts-heading {
display: flex;
align-items: flex-end;
justify-content: space-between;
gap: 12px;
margin-bottom: 8px;
}
.charts-heading h3 {
margin-bottom: 2px;
}
.charts-heading p {
margin: 0;
color: #64748B;
font-size: 9px;
font-weight: 700;
}
.chart-legend {
display: flex;
align-items: center;
gap: 10px;
color: #475569;
font-size: 8px;
font-weight: 900;
white-space: nowrap;
}
.chart-legend span {
display: inline-flex;
align-items: center;
gap: 4px;
}
.chart-legend i {
display: inline-block;
width: 8px;
height: 8px;
border-radius: 3px;
}
.legend-runs { background: #22C55E; }
.legend-wickets { background: #DC2626; border-radius: 999px !important; }
.charts-grid {
display: grid;
grid-template-columns: repeat(2, minmax(0, 1fr));
gap: 10px;
}
.chart-card {
min-width: 0;
border: 1px solid #DDE7E2;
border-radius: 16px;
padding: 10px 10px 7px;
background: linear-gradient(180deg, #FFFFFF, #F8FAFC);
box-shadow: 0 7px 16px rgba(15, 23, 42, 0.05);
overflow: hidden;
}
.chart-title {
color: #14532D;
font-size: 12px;
font-weight: 900;
}
.chart-subtitle {
color: #64748B;
font-size: 8px;
font-weight: 700;
margin-top: 2px;
}
.report-chart {
display: block;
width: 100%;
height: 168px;
margin-top: 5px;
overflow: visible;
}
.chart-grid-line {
stroke: #E2E8F0;
stroke-width: 1;
}
.chart-axis-line {
stroke: #94A3B8;
stroke-width: 1;
}
.chart-axis-text {
fill: #64748B;
font-size: 9px;
font-weight: 700;
font-family: Arial, Helvetica, sans-serif;
}
.chart-axis-title {
fill: #475569;
font-size: 9px;
font-weight: 900;
font-family: Arial, Helvetica, sans-serif;
}
.chart-value-text {
fill: #334155;
font-size: 8px;
font-weight: 900;
font-family: Arial, Helvetica, sans-serif;
}
.chart-bar {
fill: #22C55E;
}
.chart-line {
fill: none;
stroke: #16A34A;
stroke-width: 4;
stroke-linecap: round;
stroke-linejoin: round;
}
.chart-point {
fill: #16A34A;
stroke: #FFFFFF;
stroke-width: 2;
}
.chart-wicket {
fill: #DC2626;
}
.chart-wicket-text {
fill: #FFFFFF;
font-size: 7px;
font-weight: 900;
font-family: Arial, Helvetica, sans-serif;
}
.chart-empty {
height: 168px;
display: flex;
align-items: center;
justify-content: center;
color: #64748B;
font-size: 10px;
font-weight: 800;
text-align: center;
margin-top: 5px;
border-radius: 12px;
background: #F8FAFC;
border: 1px dashed #CBD5E1;
}

.super-over-summary {
position: relative;
z-index: 1;
page-break-before: always;
break-before: page;
min-height: 245mm;
padding: 12mm 8mm;
background: linear-gradient(180deg, #F5F3FF, #FFFFFF);
}
.super-over-heading {
font-size: 24px;
font-weight: 900;
text-align: center;
color: #5B21B6;
letter-spacing: 1px;
margin-top: 16mm;
}
.super-over-result {
font-size: 15px;
font-weight: 900;
text-align: center;
color: #14532D;
margin-top: 8px;
}
.super-over-score-row {
display: flex;
gap: 14px;
margin-top: 22mm;
}
.super-over-score-card {
flex: 1;
border: 1px solid #C4B5FD;
border-radius: 18px;
padding: 18px;
text-align: center;
background: #FFFFFF;
box-shadow: 0 8px 20px rgba(91,33,182,0.10);
}
.super-over-score-card span {
display: block;
font-size: 10px;
font-weight: 900;
text-transform: uppercase;
color: #7C3AED;
}
.super-over-score-card strong {
display: block;
font-size: 17px;
font-weight: 900;
color: #0F172A;
margin-top: 8px;
}
.super-over-score-card b {
display: block;
font-size: 32px;
font-weight: 900;
color: #16A34A;
margin-top: 12px;
}
.super-over-score-card small {
display: block;
font-size: 10px;
font-weight: 800;
color: #64748B;
margin-top: 5px;
}
.footer {
display: none;
position: static;
text-align: center;
color: #64748B;
font-size: 9px;
font-weight: 800;
z-index: 2;
}
.cover .footer { color: #64748B; }
  `;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>${css}</style></head><body><div class="print-footer">CricScore © ${new Date().getFullYear()} · Usama Apps Studio</div><section class="page cover"><div class="cover-top"><div class="cover-title-center"><div class="brand">Cric<span>Score</span></div><div class="brand-subtitle">Cricket Scorecard App</div><div class="cover-title-line"></div><div class="main-cover-heading">${isFullMatch ? "Match Report" : "Innings Report"}</div><div class="title-ornament">◆ ◆ ◆</div></div></div><div class="cover-report-card"><div class="match-name">${escapeHtml(matchName)}</div><div class="cover-score-row"><div class="cover-team-box"><div class="team-icon">🛡️</div><div class="cover-team-name">${escapeHtml(teamA)}</div><div class="cover-score">${firstScoreText}</div><div class="cover-overs">(${firstOversText} Overs)</div></div><div class="cover-vs">VS</div><div class="cover-team-box"><div class="team-icon">🛡️</div><div class="cover-team-name">${escapeHtml(teamB)}</div><div class="cover-score">${secondScoreText}</div><div class="cover-overs">${secondInnings ? `(${secondOversText} Overs)` : "2nd innings pending"}</div></div></div><div class="result-box"><div class="label">${isFullMatch ? "Result" : "Status"}</div><div class="result">${escapeHtml(reportResult)}</div></div><div class="cover-grid"><div class="summary-card"><div class="summary-icon">🏆</div><div><span>Player of the Match</span><strong>${isFullMatch ? escapeHtml(playerOfMatch?.name || "-") : "After match"}</strong></div></div><div class="summary-card"><div class="summary-icon">🏏</div><div><span>Top Batter</span><strong>${allBatters[0] ? `${escapeHtml(allBatters[0].name)} — ${allBatters[0].runs}` : "-"}</strong></div></div><div class="summary-card"><div class="summary-icon">🤾</div><div><span>Top Bowler</span><strong>${allBowlers[0] ? `${escapeHtml(allBowlers[0].name)} — ${allBowlers[0].wickets}/${allBowlers[0].runs}` : "-"}</strong></div></div><div class="summary-card"><div class="summary-icon">🤝</div><div><span>Best Partnership</span><strong>${highestPartnership ? `${escapeHtml(highestPartnership.pair)} — ${highestPartnership.runs}` : "-"}</strong></div></div></div></div><div class="footer">CricScore © ${new Date().getFullYear()} · Usama Apps Studio</div></section>${firstInnings ? inningsPages(firstInnings, firstBatters, firstBowlers, "1st Innings") : ""}${secondInnings ? inningsPages(secondInnings, secondBatters, secondBowlers, "2nd Innings") : ""}${superOverPages}</body></html>`;
}
