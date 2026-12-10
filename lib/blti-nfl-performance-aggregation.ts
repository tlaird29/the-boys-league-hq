import {
  calculateNflFantasyPoints,
  type NflPerformanceStats,
} from "./blti-nfl-performance-scoring";

import type {
  BltiPosition,
} from "./blti-positional-dominance";

export type NflWeeklyPerformance = {
  playerId: string;
  season: number;
  week: number;
  position: BltiPosition;
  participated: boolean;
  stats: NflPerformanceStats;
};

function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function aggregateNflPerformance(
  rows: readonly NflWeeklyPerformance[],
  season: number,
  throughWeek: number
) {
  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek > 18
  ) {
    throw new Error(
      "Invalid NFL performance period."
    );
  }

  const seen = new Set<string>();

  const grouped = new Map<
    string,
    {
      position: BltiPosition;
      games: {
        week: number;
        points: number;
      }[];
    }
  >();

  for (const row of rows) {
    if (row.season !== season) continue;

    if (
      !Number.isInteger(row.week) ||
      row.week < 1 ||
      row.week > 18
    ) {
      throw new Error("Invalid NFL week.");
    }

    if (row.week > throughWeek) continue;

    if (
      !row.playerId.trim() ||
      !["QB", "RB", "WR", "TE"].includes(
        row.position
      )
    ) {
      throw new Error(
        "Unsupported offensive player record."
      );
    }

    const key = `${row.playerId}:${row.week}`;

    if (seen.has(key)) {
      throw new Error(
        `Duplicate weekly performance: ${key}`
      );
    }

    seen.add(key);

    if (!row.participated) continue;

    const existing = grouped.get(
      row.playerId
    ) ?? {
      position: row.position,
      games: [],
    };

    if (existing.position !== row.position) {
      throw new Error(
        "Conflicting player positions."
      );
    }

    existing.games.push({
      week: row.week,
      points: calculateNflFantasyPoints(
        row.stats
      ),
    });

    grouped.set(row.playerId, existing);
  }

  return Array.from(
    grouped.entries()
  ).map(([playerId, player]) => {
    const games = player.games.sort(
      (a, b) => b.week - a.week
    );

    const total = games.reduce(
      (sum, game) => sum + game.points,
      0
    );

    const recent = games.slice(0, 4);

    const recentTotal = recent.reduce(
      (sum, game) => sum + game.points,
      0
    );

    return {
      playerId,
      position: player.position,
      season,
      throughWeek,
      gamesPlayed: games.length,
      totalFantasyPoints: round(total),
      actualPointsPerGame: round(
        total / games.length
      ),
      recentPointsPerGame: round(
        recentTotal / recent.length
      ),
      recentGamesPlayed: recent.length,
      lastPlayedWeek: games[0].week,
      weeksSinceLastGame:
        throughWeek - games[0].week,
      projectedPointsPerGame: null,
      projectionsVerified: false,
      officialRulingsEnabled: false,
    };
  });
}