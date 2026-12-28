
import {
  getProprietaryWeights,
  getMarketConfidenceMultiplier,
  validProprietaryGrade,
  roundProprietaryGrade,
  classifyProprietaryGrade,
  BLTI_PROPRIETARY_POLICY,
  type ProprietarySeasonPhase,
  type ProprietaryWeights,
} from "./blti-proprietary-policy";

import {
  calculateProprietaryProduction,
  type ProprietaryProductionInput,
} from "./blti-proprietary-production";

import type {
  BltiPosition,
} from "./blti-positional-dominance";

export type ProprietaryValuationInput = {
  id: string;
  name: string;
  position: BltiPosition;
  season: number;
  phase: ProprietarySeasonPhase;
  observedAt: string;
  identityVerified: boolean;
  currentSeasonEligible: boolean;
  marketGrade: number | null;
  independentMarketSources: number;
  positionalDominanceGrade: number | null;
  production: ProprietaryProductionInput;
  generationalEvidenceVerified: boolean;
  now?: number;
};

export function calculateProprietaryValuation(
  input: ProprietaryValuationInput
) {
  const unavailable = (reason: string) => ({
    id: input.id,
    name: input.name,
    position: input.position,
    season: input.season,
    grade: null,
    classification: null,
    confidence: "unavailable" as const,
    reason,
    components: null,
    officialRulingsEnabled: false,
  });

  const now = input.now ?? Date.now();

  const age =
    (now - Date.parse(input.observedAt)) /
    3600000;

  const maximumAge =
    input.phase === "offseason"
      ? BLTI_PROPRIETARY_POLICY
          .maximumOffseasonEvidenceAgeHours
      : BLTI_PROPRIETARY_POLICY
          .maximumEvidenceAgeHours;

  if (
    !input.id.trim() ||
    !input.name.trim() ||
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100 ||
    !input.identityVerified ||
    !input.currentSeasonEligible ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > maximumAge ||
    input.production.position !== input.position ||
    !Number.isInteger(input.independentMarketSources) ||
    input.independentMarketSources < 0
  ) {
    return unavailable(
      "Invalid, stale or unverified player evidence."
    );
  }

  if (
    !validProprietaryGrade(
      input.positionalDominanceGrade
    )
  ) {
    return unavailable(
      "Positional production evidence unavailable."
    );
  }

  if (
    input.marketGrade !== null &&
    !validProprietaryGrade(input.marketGrade)
  ) {
    return unavailable("Invalid market valuation.");
  }

  try {
    const production =
      calculateProprietaryProduction(
        input.production
      );

    const weights =
      getProprietaryWeights(input.phase);

    const marketVerified =
      input.independentMarketSources >=
      BLTI_PROPRIETARY_POLICY
        .minimumIndependentMarketSources &&
      validProprietaryGrade(input.marketGrade);

    const marketConfidenceMultiplier =
      validProprietaryGrade(input.marketGrade)
        ? getMarketConfidenceMultiplier(
            input.independentMarketSources
          )
        : 0;

    const marketEvidenceUsed =
      marketConfidenceMultiplier > 0;

    const values:
      Record<keyof ProprietaryWeights, number | null> = {
        market: marketEvidenceUsed
          ? input.marketGrade
          : null,
        projection: production.projectionGrade,
        performance: production.performanceGrade,
        positionalDominance:
          input.positionalDominanceGrade,
        workload: production.workloadGrade,
      };

    const components = (
      Object.keys(weights) as
        (keyof ProprietaryWeights)[]
    ).map(key => {
      const value = values[key];

      const weight =
        key === "performance"
          ? weights[key] *
            production.sampleReliability
          : key === "market"
            ? weights[key] *
              marketConfidenceMultiplier
            : weights[key];

      return {
        key,
        grade: value,
        weight:
          value === null ? 0 : weight,
      };
    });

    const totalWeight =
      components.reduce(
        (sum, row) => sum + row.weight,
        0
      );

    if (totalWeight < 0.45) {
      return unavailable(
        "Insufficient valuation evidence."
      );
    }

    const weightedGrade =
      components.reduce(
        (sum, row) =>
          sum + (row.grade ?? 0) * row.weight,
        0
      ) / totalWeight;

    const availabilityAdjustment =
      production.projectionIncludesAvailability
        ? 1
        : Math.sqrt(
            production.availabilityRatio
          );

    const adjusted =
      production.remainingFantasyValue
        ? weightedGrade * availabilityAdjustment
        : 0;

    let grade = roundProprietaryGrade(
      Math.min(100, Math.max(0, adjusted))
    );

    if (
      grade === 100 &&
      !input.generationalEvidenceVerified
    ) {
      grade = 99.9;
    }

    const completeEvidence =
      marketVerified &&
      production.workloadGrade !== null &&
      (
        weights.performance === 0 ||
        (
          production.performanceGrade !== null &&
          production.sampleReliability === 1
        )
      );

    return {
      id: input.id,
      name: input.name,
      position: input.position,
      season: input.season,
      grade,
      classification:
        classifyProprietaryGrade(grade),
      confidence: "provisional" as const,
      reason: null,
      components: {
        weightedGrade:
          roundProprietaryGrade(weightedGrade),
        availabilityAdjustment,
        marketVerified,
        marketEvidenceUsed,
        marketConfidenceMultiplier,
        completeEvidence,
        evidenceWeight:
          roundProprietaryGrade(
            totalWeight * 100
          ),
        contributions: components.map(row => ({
          ...row,
          effectiveWeight:
            row.weight / totalWeight,
          contribution:
            roundProprietaryGrade(
              (row.grade ?? 0) *
              row.weight / totalWeight
            ),
        })),
      },
      historicalCalibrationVerified: false,
      officialRulingsEnabled: false,
    };
  } catch {
    return unavailable(
      "Proprietary valuation calculation failed."
    );
  }
}
