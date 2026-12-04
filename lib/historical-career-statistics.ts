import type {
  reconcileHistoricalManagerSeasons,
} from "./historical-manager-reconciliation";

export const CAREER_STATISTICS_POLICY = Object.freeze({
  version: "1.0.0",
  fictionalDataOnly: true,
  liveRetrievalEnabled: false,
  historicalRetentionEnabled: false,
  publicationEnabled: false,
  includeFormerManagersInActiveRecords: false,
  tiesCountAsHalfWin: true,
  resetStreaksBetweenSeasons: true,
  sharedWeeklyAwards: true,
});

type IdentityResult = ReturnType<
  typeof reconcileHistoricalManagerSeasons
>;

export type CareerGamePhase =
  | "regular"
  | "championship"
  | "placement";

export type CareerGame = {
  season: number;
  week: number;
  teamA: string;
  teamB: string;
  pointsA: number;
  pointsB: number;
  phase: CareerGamePhase;
  completed: boolean;
  winnerTeamKey: string | null;
};

export type CareerSeason = {
  season: number;
  regularSeasonEndWeek: number;
  completedThroughWeek: number;
  seasonCompleted: boolean;
  games: readonly CareerGame[];
};

type RecordTotals = {
  games: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
};

function emptyRecord(): RecordTotals {
  return {
    games: 0,
    wins: 0,
    losses: 0,
    ties: 0,
    pointsFor: 0,
    pointsAgainst: 0,
  };
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

function addResult(
  record: RecordTotals,
  points: number,
  opponentPoints: number,
  outcome: "W" | "L" | "T"
) {
  record.games++;
  record.pointsFor += points;
  record.pointsAgainst += opponentPoints;

  if (outcome === "W") record.wins++;
  if (outcome === "L") record.losses++;
  if (outcome === "T") record.ties++;
}

function summarize(record: RecordTotals) {
  return {
    ...record,
    pointsFor: round(record.pointsFor),
    pointsAgainst: round(record.pointsAgainst),

    winningPercentage: record.games
      ? round(
          ((record.wins + record.ties * 0.5) /
            record.games) * 100
        )
      : null,

    pointsPerGame: record.games
      ? round(record.pointsFor / record.games)
      : null,

    pointsAgainstPerGame: record.games
      ? round(record.pointsAgainst / record.games)
      : null,

    pointDifferential: round(
      record.pointsFor - record.pointsAgainst
    ),
  };
}

type SeasonRecord = {
  season: number;
  totals: RecordTotals;
  regular: RecordTotals;
  championship: RecordTotals;
  placement: RecordTotals;
  completed: boolean;
  goatAwards: number;
  bumAwards: number;
};

type ManagerAccumulator = {
  managerId: string;
  managerName: string;
  activeManager: boolean;
  totals: RecordTotals;
  regular: RecordTotals;
  championship: RecordTotals;
  placement: RecordTotals;
  seasons: Map<number, SeasonRecord>;
  goatAwards: number;
  bumAwards: number;
  championships: number;
  runnerUpFinishes: number;
  championshipAppearances: number;
  playoffSeasons: Set<number>;
  longestWinningStreak: number;
  longestLosingStreak: number;
  currentWinningStreak: number;
  currentLosingStreak: number;
  lastSeason: number;
  lastWeek: number;
};

type RivalryAccumulator = {
  managerA: string;
  managerB: string;
  recordA: RecordTotals;
  recordB: RecordTotals;
};

export function calculateFictionalCareerStatistics(
  input: {
    source: "fictional-fixture";
    identities: IdentityResult;
    seasons: readonly CareerSeason[];
  }
) {
  const issues: string[] = [];

  const restrictions = {
    source: "fictional-fixture" as const,
    actualHistoricalStatisticsVerified: false,
    liveRetrievalEnabled: false,
    historicalRetentionEnabled: false,
    publicationEnabled: false,
    yahooRequests: 0,
    databaseWrites: 0,
  };

  function blocked() {
    return {
      ...restrictions,
      verified: false,
      issues: [...new Set(issues)],
      careers: [],
      activeManagerCareers: [],
      formerManagerCareers: [],
      rivalries: [],
      activeManagerRivalries: [],
      gamesAnalyzed: 0,
      seasonsAnalyzed: 0,
    };
  }

  if (input.source !== "fictional-fixture") {
    issues.push("Only fictional fixtures are permitted.");
    return blocked();
  }

  if (
    !input.identities.verified ||
    !input.identities.careerAggregationReady
  ) {
    issues.push("Manager identities are not reconciled.");
    return blocked();
  }

  const expectedSeasons = new Set(
    input.identities.expectedSeasons
  );

  const seasonMap = new Map<number, CareerSeason>();

  const ownership = new Map<
    string,
    { managerId: string; season: number }
  >();

  const managers = new Map<
    string,
    ManagerAccumulator
  >();

  for (const career of input.identities.careers) {
    if (managers.has(career.managerId)) {
      issues.push("Duplicate manager identity.");
      continue;
    }

    managers.set(career.managerId, {
      managerId: career.managerId,
      managerName: career.managerName,
      activeManager: career.activeManager,
      totals: emptyRecord(),
      regular: emptyRecord(),
      championship: emptyRecord(),
      placement: emptyRecord(),
      seasons: new Map(),
      goatAwards: 0,
      bumAwards: 0,
      championships: 0,
      runnerUpFinishes: 0,
      championshipAppearances: 0,
      playoffSeasons: new Set(),
      longestWinningStreak: 0,
      longestLosingStreak: 0,
      currentWinningStreak: 0,
      currentLosingStreak: 0,
      lastSeason: 0,
      lastWeek: 0,
    });

    for (const membership of career.teamHistory) {
      if (ownership.has(membership.teamKey)) {
        issues.push("Duplicate team ownership.");
        continue;
      }

      ownership.set(membership.teamKey, {
        managerId: career.managerId,
        season: membership.season,
      });
    }
  }

  for (const season of input.seasons) {
    if (
      !expectedSeasons.has(season.season) ||
      seasonMap.has(season.season)
    ) {
      issues.push(
        `Unexpected or duplicate season: ${season.season}.`
      );
      continue;
    }

    seasonMap.set(season.season, season);
  }

  for (const season of expectedSeasons) {
    if (!seasonMap.has(season)) {
      issues.push(`Missing season: ${season}.`);
    }
  }

  if (issues.length) return blocked();

  const orderedSeasons = [...seasonMap.values()]
    .sort((a, b) => a.season - b.season);

  const validatedGames: CareerGame[] = [];

  for (const season of orderedSeasons) {
    const regularEnd = season.regularSeasonEndWeek;
    const completedThrough = season.completedThroughWeek;
    const finalWeek = regularEnd + 3;

    if (
      !Number.isInteger(regularEnd) ||
      regularEnd < 1 ||
      finalWeek > 18 ||
      !Number.isInteger(completedThrough) ||
      completedThrough < 1 ||
      completedThrough > finalWeek ||
      season.seasonCompleted !==
        (completedThrough === finalWeek)
    ) {
      issues.push(
        `Invalid season boundaries: ${season.season}.`
      );
      continue;
    }

    const expectedTeams = [...ownership.entries()]
      .filter(([, owner]) =>
        owner.season === season.season
      )
      .map(([key]) => key);

    if (expectedTeams.length !== 10) {
      issues.push(
        `Expected ten teams in ${season.season}.`
      );
      continue;
    }

    const weeks = new Map<number, CareerGame[]>();

    for (const game of season.games) {
      const ownerA = ownership.get(game.teamA);
      const ownerB = ownership.get(game.teamB);

      const validPhase =
        game.week <= regularEnd
          ? game.phase === "regular"
          : game.phase === "championship" ||
            game.phase === "placement";

      if (
        game.season !== season.season ||
        !Number.isInteger(game.week) ||
        game.week < 1 ||
        game.week > completedThrough ||
        !game.completed ||
        !validPhase ||
        !ownerA ||
        !ownerB ||
        ownerA.season !== season.season ||
        ownerB.season !== season.season ||
        ownerA.managerId === ownerB.managerId ||
        !Number.isFinite(game.pointsA) ||
        !Number.isFinite(game.pointsB)
      ) {
        issues.push(
          `Invalid matchup in ${season.season}, week ${game.week}.`
        );
        continue;
      }

      const expectedWinner =
        game.pointsA > game.pointsB
          ? game.teamA
          : game.pointsB > game.pointsA
            ? game.teamB
            : null;

      const validWinner =
        expectedWinner !== null
          ? game.winnerTeamKey === expectedWinner
          : game.phase === "regular"
            ? game.winnerTeamKey === null
            : game.winnerTeamKey === game.teamA ||
              game.winnerTeamKey === game.teamB;

      if (!validWinner) {
        issues.push(
          `Invalid winner evidence in ${season.season}, week ${game.week}.`
        );
        continue;
      }

      const games = weeks.get(game.week) ?? [];
      games.push(game);
      weeks.set(game.week, games);
    }

    let playoffTeams: Set<string> | null = null;
    let advancingTeams: Set<string> | null = null;

    for (
      let week = 1;
      week <= completedThrough;
      week++
    ) {
      const games = weeks.get(week) ?? [];

      const seen = new Set<string>();

      for (const game of games) {
        for (const key of [game.teamA, game.teamB]) {
          if (seen.has(key)) {
            issues.push(
              `Duplicate team in ${season.season}, week ${week}.`
            );
          }

          seen.add(key);
        }
      }

      if (week <= regularEnd) {
        if (
          games.length !== 5 ||
          seen.size !== 10 ||
          expectedTeams.some(key => !seen.has(key))
        ) {
          issues.push(
            `Incomplete regular week: ${season.season}, week ${week}.`
          );
        }
      } else {
        const roundNumber = week - regularEnd;

        const championshipGames = games.filter(
          game => game.phase === "championship"
        );

        const expectedChampionshipGames =
          [4, 2, 1][roundNumber - 1];

        if (
          games.length !== 4 ||
          seen.size !== 8 ||
          championshipGames.length !==
            expectedChampionshipGames
        ) {
          issues.push(
            `Invalid playoff coverage: ${season.season}, week ${week}.`
          );
        }

        if (roundNumber === 1) {
          playoffTeams = new Set(seen);
          advancingTeams = new Set(seen);
        }

        if (
          !playoffTeams ||
          [...seen].some(
            key => !playoffTeams!.has(key)
          )
        ) {
          issues.push(
            `Unexpected playoff team in ${season.season}.`
          );
        }

        const contenders = new Set(
          championshipGames.flatMap(
            game => [game.teamA, game.teamB]
          )
        );

        if (
          !advancingTeams ||
          contenders.size !== advancingTeams.size ||
          [...contenders].some(
            key => !advancingTeams!.has(key)
          )
        ) {
          issues.push(
            `Invalid championship progression in ${season.season}, week ${week}.`
          );
        }

        advancingTeams = new Set(
          championshipGames
            .map(game => game.winnerTeamKey)
            .filter((key): key is string => key !== null)
        );
      }

      validatedGames.push(...games);
    }
  }

  if (issues.length) return blocked();

  const rivalries = new Map<
    string,
    RivalryAccumulator
  >();

  const orderedGames = validatedGames.sort(
    (a, b) =>
      a.season - b.season ||
      a.week - b.week
  );

  const weeklyScores = new Map<
    string,
    Map<string, number>
  >();

  for (const game of orderedGames) {
    const season = seasonMap.get(game.season)!;

    const managerA = managers.get(
      ownership.get(game.teamA)!.managerId
    )!;

    const managerB = managers.get(
      ownership.get(game.teamB)!.managerId
    )!;

    const participants = [
      {
        manager: managerA,
        points: game.pointsA,
        opponentPoints: game.pointsB,
        teamKey: game.teamA,
      },
      {
        manager: managerB,
        points: game.pointsB,
        opponentPoints: game.pointsA,
        teamKey: game.teamB,
      },
    ];

    for (const participant of participants) {
      const manager = participant.manager;

      const outcome =
        game.winnerTeamKey === null
          ? "T"
          : game.winnerTeamKey === participant.teamKey
            ? "W"
            : "L";

      let seasonRecord = manager.seasons.get(
        game.season
      );

      if (!seasonRecord) {
        seasonRecord = {
          season: game.season,
          totals: emptyRecord(),
          regular: emptyRecord(),
          championship: emptyRecord(),
          placement: emptyRecord(),
          completed: season.seasonCompleted,
          goatAwards: 0,
          bumAwards: 0,
        };

        manager.seasons.set(
          game.season,
          seasonRecord
        );
      }

      const records = [
        manager.totals,
        seasonRecord.totals,
        manager[game.phase],
        seasonRecord[game.phase],
      ];

      for (const record of records) {
        addResult(
          record,
          participant.points,
          participant.opponentPoints,
          outcome
        );
      }

      if (
        manager.lastSeason !== game.season ||
        manager.lastWeek + 1 !== game.week
      ) {
        manager.currentWinningStreak = 0;
        manager.currentLosingStreak = 0;
      }

      manager.currentWinningStreak =
        outcome === "W"
          ? manager.currentWinningStreak + 1
          : 0;

      manager.currentLosingStreak =
        outcome === "L"
          ? manager.currentLosingStreak + 1
          : 0;

      manager.longestWinningStreak = Math.max(
        manager.longestWinningStreak,
        manager.currentWinningStreak
      );

      manager.longestLosingStreak = Math.max(
        manager.longestLosingStreak,
        manager.currentLosingStreak
      );

      manager.lastSeason = game.season;
      manager.lastWeek = game.week;

      if (game.phase === "championship") {
        manager.playoffSeasons.add(game.season);

        if (
          season.seasonCompleted &&
          game.week ===
            season.regularSeasonEndWeek + 3
        ) {
          manager.championshipAppearances++;

          if (outcome === "W") {
            manager.championships++;
          } else {
            manager.runnerUpFinishes++;
          }
        }
      }

      const weeklyKey =
        `${game.season}:${game.week}`;

      const scores =
        weeklyScores.get(weeklyKey) ?? new Map();

      scores.set(
        manager.managerId,
        participant.points
      );

      weeklyScores.set(weeklyKey, scores);
    }

    const pair = [
      managerA.managerId,
      managerB.managerId,
    ].sort();

    const rivalryKey = JSON.stringify(pair);

    const rivalry = rivalries.get(rivalryKey) ?? {
      managerA: pair[0],
      managerB: pair[1],
      recordA: emptyRecord(),
      recordB: emptyRecord(),
    };

    for (const participant of participants) {
      const record =
        participant.manager.managerId ===
        rivalry.managerA
          ? rivalry.recordA
          : rivalry.recordB;

      const outcome =
        game.winnerTeamKey === null
          ? "T"
          : game.winnerTeamKey === participant.teamKey
            ? "W"
            : "L";

      addResult(
        record,
        participant.points,
        participant.opponentPoints,
        outcome
      );
    }

    rivalries.set(rivalryKey, rivalry);
  }

  for (const [key, scores] of weeklyScores) {
    const season = Number(key.split(":")[0]);
    const highest = Math.max(...scores.values());
    const lowest = Math.min(...scores.values());

    for (const [managerId, points] of scores) {
      const manager = managers.get(managerId)!;
      const seasonRecord = manager.seasons.get(season)!;

      if (points === highest) {
        manager.goatAwards++;
        seasonRecord.goatAwards++;
      }

      if (points === lowest) {
        manager.bumAwards++;
        seasonRecord.bumAwards++;
      }
    }
  }

  const careers = [...managers.values()].map(
    manager => {
      const seasons = [...manager.seasons.values()]
        .sort((a, b) => a.season - b.season)
        .map(season => ({
          season: season.season,
          completed: season.completed,
          totals: summarize(season.totals),
          regular: summarize(season.regular),
          championship: summarize(season.championship),
          placement: summarize(season.placement),
          goatAwards: season.goatAwards,
          bumAwards: season.bumAwards,
        }));

      const completedSeasons = seasons.filter(
        season => season.completed
      );

      const rankedSeasons = [...completedSeasons]
        .sort(
          (a, b) =>
            (b.regular.winningPercentage ?? -1) -
            (a.regular.winningPercentage ?? -1) ||
            (b.regular.pointsPerGame ?? -Infinity) -
            (a.regular.pointsPerGame ?? -Infinity) ||
            a.season - b.season
        );

      return {
        managerId: manager.managerId,
        managerName: manager.managerName,
        activeManager: manager.activeManager,
        seasonsPlayed: seasons.length,
        completedSeasons: completedSeasons.length,
        totals: summarize(manager.totals),
        regular: summarize(manager.regular),
        championship: summarize(manager.championship),
        placement: summarize(manager.placement),
        playoffAppearances: manager.playoffSeasons.size,
        championships: manager.championships,
        runnerUpFinishes: manager.runnerUpFinishes,
        championshipAppearances:
          manager.championshipAppearances,
        goatAwards: manager.goatAwards,
        bumAwards: manager.bumAwards,
        longestWinningStreak:
          manager.longestWinningStreak,
        longestLosingStreak:
          manager.longestLosingStreak,
        bestSeason: rankedSeasons[0] ?? null,
        worstSeason: rankedSeasons.at(-1) ?? null,
        seasons,
      };
    }
  ).sort(
    (a, b) =>
      b.totals.wins - a.totals.wins ||
      b.totals.pointsFor - a.totals.pointsFor ||
      a.managerId.localeCompare(b.managerId)
  );

  const rivalryResults = [...rivalries.values()]
    .map(rivalry => ({
      managerA: rivalry.managerA,
      managerB: rivalry.managerB,
      managerAName:
        managers.get(rivalry.managerA)!.managerName,
      managerBName:
        managers.get(rivalry.managerB)!.managerName,
      recordA: summarize(rivalry.recordA),
      recordB: summarize(rivalry.recordB),
    }))
    .sort(
      (a, b) =>
        b.recordA.games - a.recordA.games
    );

  return {
    ...restrictions,
    verified: true,
    issues: [],
    careers,
    activeManagerCareers: careers.filter(
      manager => manager.activeManager
    ),
    formerManagerCareers: careers.filter(
      manager => !manager.activeManager
    ),
    rivalries: rivalryResults,
    activeManagerRivalries: rivalryResults.filter(
      rivalry =>
        managers.get(rivalry.managerA)!.activeManager &&
        managers.get(rivalry.managerB)!.activeManager
    ),
    gamesAnalyzed: orderedGames.length,
    seasonsAnalyzed: orderedSeasons.length,
  };
}