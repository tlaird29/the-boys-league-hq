import {
  BLTI_NFL_SCHEDULE_POLICY,
  parseNflSchedule,
  determineCompletedNflWeek,
} from "./blti-nfl-completed-week";

import type {
  NflScheduleGame,
} from "./blti-nfl-completed-week";

import type {
  DefensePlay,
} from "./blti-defense-play-by-play";

import {
  normalizeDefenseTeam,
} from "./blti-defense-reconciliation";

import {
  reconcileDefenseFinalScores,
} from "./blti-defense-final-scores";

export function verifyDefenseGameCoverage(
  games: readonly NflScheduleGame[],
  plays: readonly DefensePlay[],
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

  const expectedIds = new Set(
    expected.map(game => game.gameId)
  );

  const observedIds = new Set(
    plays.map(play => play.gameId)
  );

  const missingGames = [...expectedIds].filter(
    id => !observedIds.has(id)
  );

  const unexpectedGames = [...observedIds].filter(
    id => !expectedIds.has(id)
  );

  const incompleteGames = expected.filter(
    game =>
      game.homeScore === null ||
      game.awayScore === null
  );

  const gameMap = new Map(
    expected.map(game => [game.gameId, game])
  );

  const invalidPlays: string[] = [];

  for (const play of plays) {
    const game = gameMap.get(play.gameId);

    if (!game) continue;

    const teams = new Set([
      normalizeDefenseTeam(game.homeTeam),
      normalizeDefenseTeam(game.awayTeam),
    ]);

    const participants = [
      play.possessionTeam,
      play.defenseTeam,
      play.touchdownTeam,
    ].filter(Boolean);

    const homeMismatch =
      Boolean(play.homeTeam) &&
      normalizeDefenseTeam(play.homeTeam ?? "") !==
        normalizeDefenseTeam(game.homeTeam);

    const awayMismatch =
      Boolean(play.awayTeam) &&
      normalizeDefenseTeam(play.awayTeam ?? "") !==
        normalizeDefenseTeam(game.awayTeam);

    if (
      play.week !== game.week ||
      homeMismatch ||
      awayMismatch ||
      participants.some(
        team => !teams.has(normalizeDefenseTeam(team))
      )
    ) {
      invalidPlays.push(
        `${play.gameId}:${play.playId}`
      );
    }
  }

  const gameCoverageVerified =
    expected.length > 0 &&
    expectedIds.size === expected.length &&
    missingGames.length === 0 &&
    unexpectedGames.length === 0 &&
    incompleteGames.length === 0 &&
    invalidPlays.length === 0;

  const finalScores =
    reconcileDefenseFinalScores(
      games,
      plays,
      season,
      throughWeek
    );

  return {
    expectedGameCount: expected.length,
    observedGameCount: observedIds.size,
    missingGames,
    unexpectedGames,
    incompleteGameIds:
      incompleteGames.map(game => game.gameId),
    invalidPlays,
    gameCoverageVerified,

    matchedFinalScoreCount:
      finalScores.matchedGameCount,

    finalScoreDiscrepancies:
      finalScores.discrepancies,

    finalScoreReconciliationVerified:
      gameCoverageVerified &&
      finalScores.finalScoreReconciliationVerified,

    scoreboardRecords: finalScores.records,

    pointsAllowedVerified: false,
    officialRulingsEnabled: false,
  };
}

export async function loadDefenseSchedule(
  season: number,
  throughWeek: number
) {
  const response = await fetch(
    BLTI_NFL_SCHEDULE_POLICY.sourceUrl,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(
        BLTI_NFL_SCHEDULE_POLICY.timeoutMs
      ),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Defense schedule HTTP ${response.status}`
    );
  }

  const finalUrl = new URL(response.url);

  if (
    finalUrl.protocol !== "https:" ||
    ![
      "github.com",
      "raw.githubusercontent.com",
    ].includes(finalUrl.hostname)
  ) {
    throw new Error("Unexpected schedule source.");
  }

  const csv = await response.text();

  if (
    Buffer.byteLength(csv, "utf8") >
    BLTI_NFL_SCHEDULE_POLICY.maximumBytes
  ) {
    throw new Error("Schedule exceeds size limit.");
  }

  const games = parseNflSchedule(csv);

  const completed = determineCompletedNflWeek(
    games,
    season
  );

  if (
    completed.status !== "ready" ||
    completed.throughWeek < throughWeek
  ) {
    throw new Error(
      "Requested completed-game coverage unavailable."
    );
  }

  return games;
}
