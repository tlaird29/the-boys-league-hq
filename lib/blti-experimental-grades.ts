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

import {
  calculateBltiPerformanceFallback,
} from "./blti-performance-fallback";

export const BLTI_EXPERIMENTAL_POLICY = {
  marketWeight: 0.45,
  modelWeight: 0.15,
  positionalWeight: 0.40,
  minimumExternalSources: 1,
  preferredExternalSources: 2,
  maximumGrade: 99.9,
  performanceFallbackEnabled: true,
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

      const forecast =
        forecastIndex.get(player.id);

      const market =
        player.preliminaryMarketEvidence;

      const model =
        player.autoDraftersValue;

      const injury =
        calculateBltiInjuryAdjustment(
          player,
          injuryContext
        );

      const externalSourceCount =
        player.externalValuationSourceCount;

      let grade: number | null = null;

      let performanceGrade:
        number | null = null;

      let valuationReason =
        "Insufficient valuation evidence.";

      let valuationMethod =
        "unavailable";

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

            valuationMethod =
              "market-performance";

            valuationReason =
              externalSourceCount >= 2
                ? "Performance and external valuation evidence."
                : "Limited external valuation evidence.";
          } else {
            const positionalScore =
              positional.positionalScore;

            if (
              typeof positionalScore ===
                "number" &&
              Number.isFinite(
                positionalScore
              )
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

              valuationMethod =
                "injury-adjusted-performance";

              valuationReason =
                injury.reason;
            } else {
              valuationReason =
                "Insufficient positional evidence for injury adjustment.";
            }
          }
        }
      }

      /*
       * Performance-only fallback.
       * Existing market-supported grades
       * are preserved.
       */

      if (
        grade === null &&
        positional &&
        forecast &&
        player.identityVerified
      ) {
        const fallback =
          calculateBltiPerformanceFallback({
            identityVerified:
              player.identityVerified,

            recordedGames:
              forecast.recordedGames,

            positionalScore:
              positional.positionalScore,

            injuryMultiplier:
              injury.multiplier,

            injuryTimelineVerified:
              injury.timelineVerified,
          });

        if (fallback.grade !== null) {
          grade = fallback.grade;

          performanceGrade =
            fallback.baselineGrade;

          valuationReason =
            fallback.reason;

          valuationMethod =
            fallback.method;
        } else {
          valuationReason =
            fallback.reason;
        }
      }

      /*
       * Confirmed season-ending or indefinite
       * IR receives zero remaining-season value.
       */

      if (
        player.identityVerified &&
        injury.timelineVerified &&
        injury.multiplier === 0
      ) {
        grade = 0;

        valuationReason =
          injury.reason;

        valuationMethod =
          "confirmed-unavailable";
      }

      if (grade === null) {
        if (injury.multiplier === null) {
          valuationReason =
            injury.reason;
        } else if (!forecast) {
          valuationReason =
            "Insufficient recorded games for forecasting.";
        } else if (!positional) {
          valuationReason =
            "Player not eligible for positional comparison.";
        }
      }

      return {
        id: player.id,
        name: player.name,
        position: player.position,
        team: player.team,

        grade,

        performanceGrade,

        valuationMethod,

        valuationReason,

        recordedGames:
          forecast?.recordedGames ?? null,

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
            : valuationMethod ===
                "confirmed-unavailable"
              ? "confirmed-unavailable"
              : valuationMethod ===
                  "performance-only"
                ? "performance-only"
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

  const sourceCoverage =
    [0, 1, 2, 3].map(sourceCount => ({
      sourceCount,

      total:
        ranked.filter(
          player =>
            player.externalSourceCount ===
            sourceCount
        ).length,

      valued:
        ranked.filter(
          player =>
            player.externalSourceCount ===
              sourceCount &&
            player.grade !== null
        ).length,
    }));

  const unresolvedReasons:
    Record<string, number> = {};

  for (const player of ranked) {
    if (player.grade !== null) {
      continue;
    }

    const reason =
      player.valuationReason;

    unresolvedReasons[reason] =
      (unresolvedReasons[reason] ?? 0) + 1;
  }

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
          player.evidenceConfidence ===
            "limited" ||
          player.evidenceConfidence ===
            "performance-only"
      ).length,

    performanceOnlyValuedPlayerCount:
      ranked.filter(
        player =>
          player.grade !== null &&
          player.valuationMethod ===
            "performance-only"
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

    sourceCoverage,

    unresolvedReasons,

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