import type {
  NflScheduleGame,
} from "./blti-nfl-completed-week";

import type {
  DefensePlay,
} from "./blti-defense-play-by-play";

import {
  normalizeDefenseTeam,
} from "./blti-defense-reconciliation";

export type DefenseScorePlay = DefensePlay & {
  homeScore?: number | null;
  awayScore?: number | null;
};

export function reconcileDefenseFinalScores(
  games: readonly NflScheduleGame[],
  plays: readonly DefenseScorePlay[],
  season: number,
  throughWeek: number
) {
  const expected = games.filter(
    game =>
      game.season === season &&
      game.gameType === "REG" &&
      game.week >= 1 &&
      game.week <= throughWeek
  );

  const grouped = new Map<
    string,
    DefenseScorePlay[]
  >();

  for (const play of plays) {
    const rows = grouped.get(play.gameId) ?? [];
    rows.push(play);
    grouped.set(play.gameId, rows);
  }

  const discrepancies: string[] = [];

  const records: {
    gameId: string;
    week: number;
    team: string;
    opponent: string;
    scoreboardPointsAllowed: number;
    fantasyPointsAllowed: number | null;
  }[] = [];

  let matchedGameCount = 0;

  for (const game of expected) {
    const rows = grouped.get(game.gameId) ?? [];

    const ordered = [...rows].sort(
      (a, b) =>
        Number(a.playId) - Number(b.playId)
    );

    const final = ordered.filter(
      row =>
        typeof row.homeScore === "number" &&
        typeof row.awayScore === "number" &&
        Number.isFinite(row.homeScore) &&
        Number.isFinite(row.awayScore)
    ).at(-1);

    if (
      !final ||
      game.homeScore === null ||
      game.awayScore === null ||
      final.homeScore !== game.homeScore ||
      final.awayScore !== game.awayScore
    ) {
      discrepancies.push(game.gameId);
      continue;
    }

    matchedGameCount++;

    const home = normalizeDefenseTeam(
      game.homeTeam
    );

    const away = normalizeDefenseTeam(
      game.awayTeam
    );

    records.push({
      gameId: game.gameId,
      week: game.week,
      team: home,
      opponent: away,
      scoreboardPointsAllowed: game.awayScore,
      fantasyPointsAllowed: null,
    });

    records.push({
      gameId: game.gameId,
      week: game.week,
      team: away,
      opponent: home,
      scoreboardPointsAllowed: game.homeScore,
      fantasyPointsAllowed: null,
    });
  }

  return {
    season,
    throughWeek,
    expectedGameCount: expected.length,
    matchedGameCount,
    discrepancyCount: discrepancies.length,
    discrepancies,
    records,

    finalScoreReconciliationVerified:
      expected.length > 0 &&
      new Set(expected.map(game => game.gameId))
        .size === expected.length &&
      matchedGameCount === expected.length &&
      discrepancies.length === 0,

    pointsAllowedVerified: false,
    officialRulingsEnabled: false,
  };
}
