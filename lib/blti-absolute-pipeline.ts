
import {
  clampBltiGrade,
  getBltiSeasonPhase,
  validBltiGrade,
  type BltiPosition,
} from "./blti-absolute-policy";

import {
  buildBltiMarketConsensus,
  type BltiMarketRanking,
} from "./blti-market-consensus";

import {
  calculateBltiMarketGrade,
} from "./blti-market-grade";

import {
  buildBltiProjectionConsensus,
  type BltiProjectionRecord,
  type BltiScoringSettings,
} from "./blti-projection-consensus";

import {
  reconcileBltiSeasonPool,
  type BltiYahooPoolInput,
} from "./blti-season-player-pool";

import {
  calculateBltiAbsoluteValue,
  type BltiAvailabilityEvidence,
  type BltiGenerationalEvidence,
} from "./blti-absolute-valuation";

export type BltiPositionBenchmark = {
  position: BltiPosition;
  replacementPointsPerGame: number;
  generationalPointsPerGame: number;
};

export type BltiPlayerEvidence = {
  playerId: string;
  season: number;
  performanceGrade: number | null;
  historicalGrade: number | null;
  availability: BltiAvailabilityEvidence;
  generationalEvidence?:
    BltiGenerationalEvidence;
};

export type BltiPipelineInput = {
  pool: BltiYahooPoolInput;
  throughWeek: number;
  playoffStartWeek: number;
  finalWeek: number;
  preseason: boolean;
  scoring: BltiScoringSettings;
  benchmarks: readonly BltiPositionBenchmark[];
  rankings: readonly BltiMarketRanking[];
  projections: readonly BltiProjectionRecord[];
  evidence: readonly BltiPlayerEvidence[];
  now?: number;
};

export function gradeBltiProjectedProduction(
  pointsPerGame: number,
  benchmark: BltiPositionBenchmark
): number {

  const replacement =
    benchmark.replacementPointsPerGame;

  const generational =
    benchmark.generationalPointsPerGame;

  if (
    !Number.isFinite(pointsPerGame) ||
    !Number.isFinite(replacement) ||
    !Number.isFinite(generational) ||
    replacement < 0 ||
    generational <= replacement
  ) {
    throw new Error(
      "Invalid absolute projection benchmark."
    );
  }

  if (pointsPerGame <= replacement) {

    return clampBltiGrade(
      replacement > 0
        ? 8 *
          Math.max(0, pointsPerGame) /
          replacement
        : 0
    );
  }

  const strength =
    (pointsPerGame - replacement) /
    (generational - replacement);

  return clampBltiGrade(
    8 + 92 *
    Math.pow(
      Math.max(0, strength),
      0.75
    )
  );
}

export function buildBltiAbsolutePipeline(
  input: BltiPipelineInput
) {

  const now =
    input.now ?? Date.now();

  const pool =
    reconcileBltiSeasonPool(
      input.pool,
      now
    );

  const phase =
    getBltiSeasonPhase(
      input.throughWeek === 0
        ? 0
        : input.throughWeek + 1,
      input.playoffStartWeek,
      input.finalWeek,
      input.preseason
    );

  const issues = [...pool.issues];

  const benchmarks = new Map<
    BltiPosition,
    BltiPositionBenchmark
  >();

  for (const benchmark of input.benchmarks) {

    if (
      benchmarks.has(
        benchmark.position
      ) ||
      !Number.isFinite(
        benchmark.replacementPointsPerGame
      ) ||
      !Number.isFinite(
        benchmark.generationalPointsPerGame
      ) ||
      benchmark.replacementPointsPerGame < 0 ||
      benchmark.generationalPointsPerGame <=
        benchmark.replacementPointsPerGame
    ) {
      issues.push(
        "Invalid or duplicate position benchmark."
      );
      continue;
    }

    benchmarks.set(
      benchmark.position,
      benchmark
    );
  }

  const evidence = new Map<
    string,
    BltiPlayerEvidence
  >();

  for (const row of input.evidence) {

    if (
      evidence.has(row.playerId) ||
      row.season !== input.pool.season
    ) {
      issues.push(
        "Duplicate or cross-season player evidence."
      );
      continue;
    }

    evidence.set(row.playerId, row);
  }

  if (
    input.scoring.passingTouchdown !== 6 ||
    input.scoring.reception !== 1
  ) {
    issues.push(
      "League scoring does not match BLTI settings."
    );
  }

  if (
    !Number.isInteger(input.throughWeek) ||
    input.throughWeek < 0 ||
    input.throughWeek > input.finalWeek
  ) {
    issues.push(
      "Invalid statistical coverage period."
    );
  }

  for (
    const position of
      ["QB", "RB", "WR", "TE"] as const
  ) {
    if (!benchmarks.has(position)) {
      issues.push(
        `Missing ${position} benchmark.`
      );
    }
  }

  const valuations = [];

  if (issues.length === 0) {

    for (const player of pool.players) {

      const benchmark =
        benchmarks.get(player.position)!;

      const currentEvidence =
        evidence.get(player.playerId);

      const market =
        buildBltiMarketConsensus(
          player.playerId,
          player.season,
          input.rankings,
          now
        );

      const projection =
        buildBltiProjectionConsensus({
          playerId: player.playerId,
          season: player.season,
          position: player.position,
          throughWeek: input.throughWeek,
          finalWeek: input.finalWeek,
          scoring: input.scoring,
          records: input.projections,
          now,
        });

      const projectionGrade =
        projection.projectedPointsPerGame === null
          ? null
          : gradeBltiProjectedProduction(
              projection.projectedPointsPerGame,
              benchmark
            );

      const marketGrade =
        calculateBltiMarketGrade(
          market,
          projectionGrade
        );

      const valuation =
        calculateBltiAbsoluteValue({
          playerId: player.playerId,
          season: player.season,
          position: player.position,
          phase,
          rookie: player.rookie === true,
          eligible: true,
          identityVerified: true,
          currentSeasonPoolVerified: true,
          market,
          marketGrade,
          projectionGrade,

          performanceGrade:
            currentEvidence?.performanceGrade ??
            null,

          historicalGrade:
            player.rookie === false
              ? currentEvidence?.historicalGrade ??
                null
              : null,

          projectionSources:
            projection.sourceCount,

          availability:
            currentEvidence?.availability ?? {
              verified: false,
              season: player.season,
              remainingFantasyGames: 0,
              expectedPlayableGames: 0,
              expectedWorkloadRatio: 0,
              alreadyReflectedInGrades: false,
              status: "unknown",
            },

          generationalEvidence:
            currentEvidence?.generationalEvidence,
        });

      valuations.push({
        player,
        valuation,
        market,
        projection,
        projectionGrade,
        marketGrade,
      });
    }
  }

  const calculated =
    valuations.filter(
      row =>
        row.valuation.status === "calculated" &&
        validBltiGrade(row.valuation.grade)
    );

  const corroborated =
    calculated.filter(
      row =>
        row.valuation.confidence ===
          "corroborated"
    );

  const coverage =
    pool.players.length > 0
      ? calculated.length /
        pool.players.length
      : 0;

  return {
    status:
      issues.length > 0
        ? "blocked" as const
        : calculated.length === 0
          ? "unavailable" as const
          : "calculated" as const,

    season: input.pool.season,

    throughWeek: input.throughWeek,

    phase,

    calculatedAt:
      new Date(now).toISOString(),

    eligiblePlayers:
      pool.players.length,

    calculatedPlayers:
      calculated.length,

    corroboratedPlayers:
      corroborated.length,

    unresolvedPlayers:
      pool.players.length -
      calculated.length,

    coverage,

    valuations,

    issues,

    historicalCalibrationVerified: false,

    databaseWrites: 0,

    officialRulingsEnabled: false,
  };
}
