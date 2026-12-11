import {
  calculateBltiKickerPoints,
  calculateBltiDefensePoints,
  validateSpecialScoring,
  type BltiKickerStats,
  type BltiDefenseStats,
  type BltiSpecialScoringSettings,
} from "./blti-special-teams-scoring";

export type BltiSpecialTeamsWeek = {
  playerId: string;
  season: number;
  week: number;
  identityVerified: boolean;
  statisticsComplete: boolean;
} & (
  | {
      position: "K";
      statistics: BltiKickerStats;
    }
  | {
      position: "DEF";
      statistics: BltiDefenseStats;
    }
);

export function buildBltiSpecialTeamsPerformance(
  rows: readonly BltiSpecialTeamsWeek[],
  settings: BltiSpecialScoringSettings,
  season: number,
  throughWeek: number,
  leagueKey: string
) {
  if (
    !validateSpecialScoring(
      settings,
      season,
      leagueKey
    )
  ) {
    return {
      status: "unavailable" as const,
      reason: "League scoring not verified.",
      players: [],
      officialRulingsEnabled: false,
    };
  }

  if (
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek > 18
  ) {
    throw new Error("Invalid NFL week.");
  }

  const seen = new Set<string>();

  const groups = new Map<
    string,
    {
      playerId: string;
      position: "K" | "DEF";
      games: {
        week: number;
        points: number;
      }[];
    }
  >();

  const rejected = new Set<string>();

  for (const row of rows) {
    if (
      row.season !== season ||
      !Number.isInteger(row.week) ||
      row.week < 1 ||
      row.week > throughWeek
    ) {
      continue;
    }

    if (
      !row.playerId.trim() ||
      !row.identityVerified ||
      !row.statisticsComplete
    ) {
      rejected.add(row.playerId);
      continue;
    }

    const key =
      `${row.playerId}:${row.week}`;

    if (seen.has(key)) {
      rejected.add(row.playerId);
      continue;
    }

    seen.add(key);

    try {
      const points =
        row.position === "K"
          ? calculateBltiKickerPoints(
              row.statistics,
              settings
            )
          : calculateBltiDefensePoints(
              row.statistics,
              settings
            );

      const group =
        groups.get(row.playerId) ?? {
          playerId: row.playerId,
          position: row.position,
          games: [],
        };

      if (
        group.position !== row.position
      ) {
        rejected.add(row.playerId);
        continue;
      }

      group.games.push({
        week: row.week,
        points,
      });

      groups.set(row.playerId, group);
    } catch {
      rejected.add(row.playerId);
    }
  }

  const players = [...groups.values()]
    .filter(
      row => !rejected.has(row.playerId)
    )
    .map(row => {
      const games = [...row.games].sort(
        (a, b) => a.week - b.week
      );

      const recent = games.slice(-3);

      const average = (
        values: typeof games
      ) =>
        values.reduce(
          (sum, game) =>
            sum + game.points,
          0
        ) / values.length;

      const seasonAverage =
        average(games);

      const recentAverage =
        average(recent);

      return {
        playerId: row.playerId,

        position: row.position,

        recordedGames: games.length,

        actualPointsPerGame:
          seasonAverage,

        recentPointsPerGame:
          recentAverage,

        estimatedPointsPerGame:
          games.length >= 3
            ? seasonAverage * 0.55 +
              recentAverage * 0.45
            : null,

        weeklyScores: games,

        latestRecordedWeek:
          games[games.length - 1].week,

        scoringVerified: true,

        projectionsVerified: false,

        officialRulingsEnabled: false,
      };
    });

  return {
    status: "experimental" as const,

    season,

    throughWeek,

    players,

    rejectedPlayerCount:
      rejected.size,

    playerCount: players.length,

    kickerCount:
      players.filter(
        row => row.position === "K"
      ).length,

    defenseCount:
      players.filter(
        row => row.position === "DEF"
      ).length,

    officialRulingsEnabled: false,
  };
}