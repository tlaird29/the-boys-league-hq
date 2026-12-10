
import type {
  BltiPosition,
} from "./blti-positional-dominance";

import {
  roundProprietaryGrade,
} from "./blti-proprietary-policy";

export type ProductionBenchmark = {
  replacement: number;
  reliable: number;
  elite: number;
  exceptional: number;
};

export const BLTI_PRODUCTION_BENCHMARKS:
  Record<BltiPosition, ProductionBenchmark> = {
    RB: {
      replacement: 7,
      reliable: 14,
      elite: 21,
      exceptional: 29,
    },
    WR: {
      replacement: 8,
      reliable: 14,
      elite: 21,
      exceptional: 29,
    },
    TE: {
      replacement: 6,
      reliable: 10,
      elite: 16,
      exceptional: 23,
    },
    QB: {
      replacement: 17,
      reliable: 23,
      elite: 30,
      exceptional: 38,
    },
    DEF: {
      replacement: 4,
      reliable: 7,
      elite: 11,
      exceptional: 17,
    },
    K: {
      replacement: 5,
      reliable: 8,
      elite: 11,
      exceptional: 15,
    },
  };

export type ProprietaryProductionInput = {
  position: BltiPosition;
  actualPointsPerGame: number | null;
  projectedPointsPerGame: number;
  gamesPlayed: number;
  remainingTeamGames: number;
  expectedAvailableGames: number;
  workloadGrade: number | null;
  projectionIncludesAvailability: boolean;
};

function interpolate(
  value: number,
  points: readonly [number, number][]
) {
  if (value <= points[0][0]) {
    return points[0][1];
  }

  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];

    if (value <= x2) {
      const ratio = (value - x1) / (x2 - x1);

      return y1 + ratio * (y2 - y1);
    }
  }

  return points[points.length - 1][1];
}

export function gradeProduction(
  position: BltiPosition,
  pointsPerGame: number
): number {
  const benchmark =
    BLTI_PRODUCTION_BENCHMARKS[position];

  if (
    !benchmark ||
    !Number.isFinite(pointsPerGame)
  ) {
    throw new Error("Invalid production evidence.");
  }

  return roundProprietaryGrade(
    interpolate(
      Math.max(0, pointsPerGame),
      [
        [0, 0],
        [benchmark.replacement, 15],
        [benchmark.reliable, 55],
        [benchmark.elite, 85],
        [benchmark.exceptional, 100],
      ]
    )
  );
}

export function calculateProprietaryProduction(
  input: ProprietaryProductionInput
) {
  if (
    !Number.isFinite(input.projectedPointsPerGame) ||
    !Number.isInteger(input.gamesPlayed) ||
    input.gamesPlayed < 0 ||
    !Number.isInteger(input.remainingTeamGames) ||
    input.remainingTeamGames < 0 ||
    input.remainingTeamGames > 20 ||
    !Number.isFinite(input.expectedAvailableGames) ||
    input.expectedAvailableGames < 0 ||
    input.expectedAvailableGames >
      input.remainingTeamGames ||
    (
      input.actualPointsPerGame !== null &&
      !Number.isFinite(input.actualPointsPerGame)
    ) ||
    (
      input.workloadGrade !== null &&
      (
        !Number.isFinite(input.workloadGrade) ||
        input.workloadGrade < 0 ||
        input.workloadGrade > 100
      )
    )
  ) {
    throw new Error("Invalid production inputs.");
  }

  const availabilityRatio =
    input.remainingTeamGames === 0
      ? 0
      : input.expectedAvailableGames /
        input.remainingTeamGames;

  const projectionGrade = gradeProduction(
    input.position,
    input.projectedPointsPerGame
  );

  const performanceGrade =
    input.actualPointsPerGame === null ||
    input.gamesPlayed === 0
      ? null
      : gradeProduction(
          input.position,
          input.actualPointsPerGame
        );

  const sampleReliability =
    Math.min(1, input.gamesPlayed / 8);

  return {
    projectionGrade,
    performanceGrade,
    workloadGrade: input.workloadGrade,
    availabilityRatio,
    sampleReliability,
    projectionIncludesAvailability:
      input.projectionIncludesAvailability,
    remainingFantasyValue:
      input.remainingTeamGames > 0 &&
      input.expectedAvailableGames > 0,
    benchmarksCalibrated: false,
  };
}
