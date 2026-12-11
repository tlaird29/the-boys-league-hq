import {
  calculatePositionalDominance,
} from "./blti-positional-dominance";

import type {
  buildExpandedValuationEvidence,
} from "./blti-expanded-valuation-evidence";

import type {
  BltiForecastInput,
} from "./blti-performance-forecast";

import {
  calculateBltiInjuryAdjustment,
  applyBltiInjuryAdjustment,
  type BltiInjuryContext,
} from "./blti-injury-valuation";

export const BLTI_EXPERIMENTAL_POLICY = {
  marketWeight: 0.45,
  modelWeight: 0.15,
  positionalWeight: 0.40,
  minimumExternalSources: 1,
  preferredExternalSources: 2,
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
  forecasts: readonly BltiForecastInput[],
  injuryContext?: BltiInjuryContext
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
      player.team !== null &&
      (
        player.catalogActive ||
        ["IR", "OUT", "PUP"].includes(
          (player.injuryStatus ?? "")
            .trim()
            .toUpperCase()
        )
      ) &&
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

      const injury =
        calculateBltiInjuryAdjustment(
          player,
          injuryContext
        );

      let grade: number | null = null;

      let performanceGrade:
        number | null = null;

      let valuationReason =
        "Insufficient valuation evidence.";

      const externalSourceCount =
        player.externalValuationSourceCount;

      if (
        positional &&
        externalSourceCount >=
          BLTI_EXPERIMENTAL_POLICY
            .minimumExternalSources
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
            typeof row.value === "number" &&
            Number.isFinite(row.value) &&
            row.value >= 0 &&
            row.value <= 100
        );

        const totalWeight =
          components.reduce(
            (sum, row) =>
              sum + row.weight,
            0
          );

        const weighted =
          totalWeight > 0
            ? components.reduce(
                (sum, row) =>
                  sum +
                  row.value! * row.weight,
                0
              ) / totalWeight
            : null;

        if (weighted !== null) {
          performanceGrade =
            Math.round(
              Math.min(
                BLTI_EXPERIMENTAL_POLICY
                  .maximumGrade,
                Math.max(0, weighted)
              ) * 10
            ) / 10;

          if (injury.multiplier === null) {
            valuationReason =
              injury.reason;
          } else if (
            injury.multiplier === 1
          ) {
            grade = performanceGrade;

            valuationReason =
              externalSourceCount >= 2
                ? "Performance and external valuation evidence."
                : "Limited external valuation evidence.";
          } else {
            /*
             * External market grades may already
             * include injury discounts.
             *
             * Use positional performance as the
             * provisional injury-neutral baseline
             * instead of discounting the blended
             * market grade a second time.
             */

            const positionalScore =
              positional.positionalScore;

            if (
              typeof positionalScore === "number" &&
              Number.isFinite(positionalScore)
            ) {
              const positionalBaseline =
                Math.min(
                  BLTI_EXPERIMENTAL_POLICY
                    .maximumGrade,
                  Math.max(
                    0,
                    positionalScore
                  )
                );

              grade =
                applyBltiInjuryAdjustment(
                  positionalBaseline,
                  injury.multiplier
                );

              valuationReason =
                injury.reason;
            } else {
              grade = null;

              valuationReason =
                "Insufficient positional evidence for injury adjustment.";
            }
          }
        }
      }

      /*
       * Confirmed indefinite IR and season-ending
       * injuries receive zero remaining-season
       * value, even without a performance grade.
       */

      if (
        player.identityVerified &&
        injury.timelineVerified &&
        injury.multiplier === 0
      ) {
        grade = 0;

        valuationReason =
          injury.reason;
      }

      return {
        id: player.id,
        name: player.name,
        position: player.position,
        team: player.team,

        grade,

        performanceGrade,

        valuationReason,

        injuryMultiplier:
          injury.multiplier,

        injuryTimelineVerified:
          injury.timelineVerified,

        expectedWeeksMissed:
          injury.expectedWeeksMissed,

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

        externalSourceCount,

        availability:
          player.availability,

        injuryStatus:
          player.injuryStatus,

        confidence:
          grade === null
            ? "unavailable"
            : "experimental",

        evidenceConfidence:
          grade === null
            ? "unavailable"
            : injury.timelineVerified &&
                grade === 0
              ? "confirmed-unavailable"
              : externalSourceCount >= 2
                ? "multiple-sources"
                : "limited",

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

    playerCount:
      ranked.length,

    valuedPlayerCount:
      ranked.filter(
        player => player.grade !== null
      ).length,

    unresolvedPlayerCount:
      ranked.filter(
        player => player.grade === null
      ).length,

    zeroValuePlayerCount:
      ranked.filter(
        player => player.grade === 0
      ).length,

    positiveValuePlayerCount:
      ranked.filter(
        player =>
          player.grade !== null &&
          player.grade > 0
      ).length,

    limitedEvidencePlayerCount:
      ranked.filter(
        player =>
          player.evidenceConfidence === "limited"
      ).length,

    injuryAdjustedPlayerCount:
      ranked.filter(
        player =>
          player.grade !== null &&
          player.injuryMultiplier !== null &&
          player.injuryMultiplier < 1
      ).length,

    unresolvedInjuryPlayerCount:
      ranked.filter(
        player =>
          player.injuryMultiplier === null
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