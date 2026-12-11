
import type {
  loadBltiLiveKickerPerformance,
} from "./blti-live-kicker-performance";

import {
  limitSpecialTeamsGrade,
} from "./blti-special-teams-policy";

type Performance =
  Awaited<
    ReturnType<
      typeof loadBltiLiveKickerPerformance
    >
  >;

export const BLTI_KICKER_GRADE_POLICY = {
  replacementRank: 11,
  minimumPool: 24,
  starterBaseline: 3,
  pointsAboveReplacementWeight: 2,
  maximumGrade: 15,
  historicalCalibrationVerified: false,
  officialRulingsEnabled: false,
} as const;

export function buildBltiLiveKickerGrades(
  performance: Performance,
  activePlayerIds: readonly string[]
) {
  const active = new Set(activePlayerIds);

  const ranked =
    performance.eligiblePlayers
      .filter(player =>
        active.has(player.playerId) &&
        player.estimatedPointsPerGame !== null &&
        Number.isFinite(
          player.estimatedPointsPerGame
        )
      )
      .sort((a, b) =>
        (
          b.estimatedPointsPerGame ?? 0
        ) -
        (
          a.estimatedPointsPerGame ?? 0
        )
      );

  if (
    performance.status !== "experimental" ||
    !performance.minimumCoverageMet ||
    performance.identityCoveragePercent < 90 ||
    ranked.length <
      BLTI_KICKER_GRADE_POLICY.minimumPool
  ) {
    return {
      status: "blocked" as const,
      reason: "Insufficient kicker evidence.",
      players: [],
      officialRulingsEnabled: false,
    };
  }

  const replacement =
    ranked[
      BLTI_KICKER_GRADE_POLICY
        .replacementRank - 1
    ].estimatedPointsPerGame!;

  const players = ranked.map((player, i) => {
    const estimated =
      player.estimatedPointsPerGame!;

    const aboveReplacement =
      estimated - replacement;

    const grade =
      limitSpecialTeamsGrade(
        "K",
        BLTI_KICKER_GRADE_POLICY
          .starterBaseline +
        aboveReplacement *
        BLTI_KICKER_GRADE_POLICY
          .pointsAboveReplacementWeight
      );

    return {
      id: player.playerId,
      position: "K" as const,
      grade,
      positionalRank: i + 1,
      positionalPoolSize: ranked.length,
      actualPointsPerGame:
        player.actualPointsPerGame,
      estimatedPointsPerGame: estimated,
      recordedGames:
        player.recordedGames,
      pointsAboveReplacement:
        aboveReplacement,
      replacementPointsPerGame:
        replacement,
      valuationMethod:
        "special-teams-performance",
      historicalCalibrationVerified: false,
      projectionsVerified: false,
      officialRulingsEnabled: false,
    };
  });

  return {
    status: "experimental" as const,
    players,
    reason: null,
    officialRulingsEnabled: false,
  };
}
