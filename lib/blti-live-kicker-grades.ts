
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
  minimumIdentityCoverage: 90,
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
  const active =
    new Set(activePlayerIds);

  const ranked =
    performance.eligiblePlayers
      .filter(player =>
        active.has(player.playerId) &&
        player.recordedGames >= 3 &&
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
        ) ||
        a.playerId.localeCompare(
          b.playerId
        )
      );

  const issues: string[] = [];

  if (
    performance.status !== "experimental"
  ) {
    issues.push(
      "Scoring performance unavailable."
    );
  }

  if (
    performance.identityCoveragePercent <
    BLTI_KICKER_GRADE_POLICY
      .minimumIdentityCoverage
  ) {
    issues.push(
      `Weekly identity coverage: ${
        performance.identityCoveragePercent
      }%; minimum 90%.`
    );
  }

  if (
    performance.uniqueIdentityCoveragePercent <
    BLTI_KICKER_GRADE_POLICY
      .minimumIdentityCoverage
  ) {
    issues.push(
      `Unique player identity coverage: ${
        performance.uniqueIdentityCoveragePercent
      }%; minimum 90%.`
    );
  }

  if (
    !performance.minimumCoverageMet ||
    ranked.length <
      BLTI_KICKER_GRADE_POLICY.minimumPool
  ) {
    issues.push(
      `Eligible active kickers: ${
        ranked.length
      }; minimum 24.`
    );
  }

  if (
    new Set(
      ranked.map(player => player.playerId)
    ).size !== ranked.length
  ) {
    issues.push(
      "Duplicate kicker identities."
    );
  }

  if (issues.length) {
    return {
      status: "blocked" as const,
      reason: issues.join(" "),
      players: [],
      officialRulingsEnabled: false,
    };
  }

  const replacement =
    ranked[
      BLTI_KICKER_GRADE_POLICY
        .replacementRank - 1
    ].estimatedPointsPerGame!;

  const players = ranked.map(
    (player, i) => {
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

        positionalPoolSize:
          ranked.length,

        actualPointsPerGame:
          player.actualPointsPerGame,

        estimatedPointsPerGame:
          estimated,

        recordedGames:
          player.recordedGames,

        pointsAboveReplacement:
          aboveReplacement,

        replacementPointsPerGame:
          replacement,

        valuationMethod:
          "special-teams-performance",

        historicalCalibrationVerified:
          false,

        projectionsVerified: false,

        officialRulingsEnabled: false,
      };
    }
  );

  return {
    status: "experimental" as const,

    players,

    reason: null,

    officialRulingsEnabled: false,
  };
}
