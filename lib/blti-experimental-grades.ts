import {
  calculatePositionalDominance,
} from "./blti-positional-dominance";

import type {
  buildExpandedValuationEvidence,
} from "./blti-expanded-valuation-evidence";

import type {
  BltiForecastInput,
} from "./blti-performance-forecast";

export const BLTI_EXPERIMENTAL_POLICY = {
  marketWeight: 0.45,
  modelWeight: 0.15,
  positionalWeight: 0.40,
  minimumExternalSources: 2,
  maximumGrade: 99.9,
  historicalCalibrationVerified: false,
  officialRulingsEnabled: false,
} as const;

type ExpandedEvidence =
  ReturnType<
    typeof buildExpandedValuationEvidence
  >;

export function calculateExperimentalBltiGrades(
  evidence: ExpandedEvidence,
  forecasts: readonly BltiForecastInput[]
) {
  const forecastIndex = new Map(
    forecasts.map(row => [
      row.playerId,
      row,
    ])
  );

  const eligible =
    evidence.players.filter(player =>
      player.identityVerified &&
      player.catalogActive &&
      player.team !== null &&
      player.availability !== "unavailable" &&
      player.estimatedPointsPerGame !== null &&
      Number.isFinite(
        player.estimatedPointsPerGame
      ) &&
      forecastIndex.has(player.id)
    );

  const dominance =
    calculatePositionalDominance(
      eligible.map(player => ({
        id: player.id,
        position: player.position,
        actualPointsPerGame:
          player.actualPointsPerGame,
        projectedPointsPerGame:
          player.estimatedPointsPerGame!,
        gamesPlayed:
          forecastIndex.get(player.id)!
            .recordedGames,
      }))
    );

  const positionalIndex = new Map(
    dominance.map(player => [
      player.id,
      player,
    ])
  );

  const players = evidence.players.map(
    player => {
      const positional =
        positionalIndex.get(player.id);

      const market =
        player.preliminaryMarketEvidence;

      const model =
        player.autoDraftersValue;

      let grade: number | null = null;

      if (
        positional &&
        player.externalValuationSourceCount >=
          BLTI_EXPERIMENTAL_POLICY
            .minimumExternalSources &&
        market !== null &&
        Number.isFinite(market)
      ) {
        const components = [
          {
            value: market,
            weight:
              BLTI_EXPERIMENTAL_POLICY
                .marketWeight,
          },
          {
            value: model,
            weight:
              BLTI_EXPERIMENTAL_POLICY
                .modelWeight,
          },
          {
            value:
              positional.positionalScore,
            weight:
              BLTI_EXPERIMENTAL_POLICY
                .positionalWeight,
          },
        ].filter(
          row =>
            row.value !== null &&
            Number.isFinite(row.value)
        );

        const totalWeight =
          components.reduce(
            (sum, row) =>
              sum + row.weight,
            0
          );

        const weighted =
          components.reduce(
            (sum, row) =>
              sum +
              row.value! * row.weight,
            0
          ) / totalWeight;

        grade =
          Math.round(
            Math.min(
              BLTI_EXPERIMENTAL_POLICY
                .maximumGrade,
              Math.max(0, weighted)
            ) * 10
          ) / 10;
      }

      return {
        id: player.id,
        name: player.name,
        position: player.position,
        team: player.team,
        grade,

        positionalRank:
          positional?.positionalRank ?? null,

        positionalPoolSize:
          positional?.playerPoolSize ?? 0,

        pointsAboveReplacement:
          positional?.pointsAboveReplacement ??
          null,

        dominancePremium:
          positional?.dominancePremium ??
          null,

        estimatedPointsPerGame:
          player.estimatedPointsPerGame,

        actualPointsPerGame:
          player.actualPointsPerGame,

        marketEvidence: market,

        modelEvidence: model,

        externalSourceCount:
          player.externalValuationSourceCount,

        availability:
          player.availability,

        injuryStatus:
          player.injuryStatus,

        confidence:
          grade === null
            ? "unavailable"
            : "experimental",

        officialRulingsEnabled: false,
      };
    }
  );

  players.sort(
    (a, b) =>
      (b.grade ?? -1) -
      (a.grade ?? -1) ||
      a.name.localeCompare(b.name)
  );

  const ranked = players.map(
    player => ({
      ...player,

      overallRank:
        player.grade === null
          ? null
          : players.findIndex(
              row =>
                row.grade === player.grade
            ) + 1,
    })
  );

  return {
    calculatedAt:
      new Date().toISOString(),

    playerCount: ranked.length,

    valuedPlayerCount:
      ranked.filter(
        player => player.grade !== null
      ).length,

    unresolvedPlayerCount:
      ranked.filter(
        player => player.grade === null
      ).length,

    players: ranked,

    historicalCalibrationVerified: false,

    projectionsVerified: false,

    officialRulingsEnabled: false,
  };
}

export type ExperimentalBltiCatalog =
  ReturnType<
    typeof calculateExperimentalBltiGrades
  >;