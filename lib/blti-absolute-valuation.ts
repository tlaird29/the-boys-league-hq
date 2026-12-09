
import {

  BLTI_ABSOLUTE_POLICY,

  clampBltiGrade,

  classifyBltiGrade,

  getBltiSeasonWeights,

  validBltiGrade,

  type BltiPosition,

  type BltiSeasonPhase,

} from "./blti-absolute-policy";

import type {

  BltiMarketConsensus,

} from "./blti-market-consensus";

export type BltiAvailabilityEvidence = {

  verified: boolean;

  season: number;

  remainingFantasyGames: number;

  expectedPlayableGames: number;

  expectedWorkloadRatio: number;

  alreadyReflectedInGrades: boolean;

  status:

    | "healthy"

    | "questionable"

    | "injured"

    | "suspended"

    | "season-ending"

    | "unknown";
};

export type BltiGenerationalEvidence = {

  verified: boolean;

  season: number;

  currentSeasonGames: number;

  historicalBenchmarkPercentile: number;

  currentSeasonDominanceGrade: number;

  remainingSeasonProjectionGrade: number;
};

export type BltiAbsoluteInput = {

  playerId: string;

  season: number;

  position: BltiPosition;

  phase: BltiSeasonPhase;

  rookie: boolean;

  eligible: boolean;

  identityVerified: boolean;

  currentSeasonPoolVerified: boolean;

  market: BltiMarketConsensus;

  marketGrade: number | null;

  projectionGrade: number | null;

  performanceGrade: number | null;

  historicalGrade: number | null;

  projectionSources: number;

  availability: BltiAvailabilityEvidence;

  generationalEvidence?:
    BltiGenerationalEvidence;
};

export type BltiAbsoluteValuation = {

  playerId: string;

  season: number;

  formulaVersion: string;

  grade: number | null;

  classification: string | null;

  status:

    | "calculated"

    | "unavailable"

    | "ineligible";

  confidence:

    | "corroborated"

    | "provisional"

    | "unavailable";

  availabilityMultiplier: number | null;

  generational: boolean;

  componentsUsed: string[];

  issues: string[];

  officialRulingsEnabled: false;
};

export function calculateBltiAbsoluteValue(

  input: BltiAbsoluteInput

): BltiAbsoluteValuation {

  const result:
    BltiAbsoluteValuation = {

      playerId: input.playerId,

      season: input.season,

      formulaVersion:
        BLTI_ABSOLUTE_POLICY.version,

      grade: null,

      classification: null,

      status: "unavailable",

      confidence: "unavailable",

      availabilityMultiplier: null,

      generational: false,

      componentsUsed: [],

      issues: [],

      officialRulingsEnabled: false,
    };

  if (

    !input.playerId.trim() ||

    !Number.isInteger(input.season) ||

    input.season < 2020 ||

    input.season > 2100 ||

    !input.identityVerified ||

    !input.currentSeasonPoolVerified ||

    !["QB", "RB", "WR", "TE"]
      .includes(input.position)

  ) {

    result.issues.push(
      "Player identity or season eligibility is unverified."
    );

    return result;
  }

  if (!input.eligible) {

    result.status = "ineligible";

    return result;
  }

  const availability =
    input.availability;

  if (

    !availability.verified ||

    availability.season !==
      input.season ||

    availability.status === "unknown" ||

    !Number.isInteger(
      availability.remainingFantasyGames
    ) ||

    availability.remainingFantasyGames < 0 ||

    availability.remainingFantasyGames > 20 ||

    !Number.isFinite(
      availability.expectedPlayableGames
    ) ||

    availability.expectedPlayableGames < 0 ||

    availability.expectedPlayableGames >
      availability.remainingFantasyGames ||

    !Number.isFinite(
      availability.expectedWorkloadRatio
    ) ||

    availability.expectedWorkloadRatio < 0 ||

    availability.expectedWorkloadRatio > 1

  ) {

    result.issues.push(
      "Current availability evidence is insufficient."
    );

    return result;
  }

  if (

    input.phase === "completed" ||

    availability.remainingFantasyGames === 0 ||

    availability.status === "season-ending" ||

    availability.expectedPlayableGames === 0

  ) {

    result.grade = 0;

    result.classification =
      classifyBltiGrade(0);

    result.status = "calculated";

    result.confidence = "provisional";

    result.availabilityMultiplier = 0;

    return result;
  }

  const weights =
    getBltiSeasonWeights(input.phase);

  const marketEligible =

    input.market.playerId ===
      input.playerId &&

    input.market.season ===
      input.season &&

    input.market.sourceCount > 0 &&

    input.market.freshness !==
      "unavailable" &&

    validBltiGrade(input.marketGrade);

  const projectionEligible =

    Number.isInteger(
      input.projectionSources
    ) &&

    input.projectionSources >= 1 &&

    validBltiGrade(
      input.projectionGrade
    );

  if (!projectionEligible) {

    result.issues.push(
      "A current-season projection is required."
    );

    return result;
  }

  const components = [

    {

      name: "market",

      value:

        marketEligible
          ? input.marketGrade
          : null,

      weight: weights.market,
    },

    {

      name: "projection",

      value: input.projectionGrade,

      weight: weights.projection,
    },

    {

      name: "performance",

      value: input.performanceGrade,

      weight: weights.performance,
    },

    {

      name: "historical",

      value:

        input.rookie
          ? null
          : input.historicalGrade,

      weight: weights.historical,
    },
  ];

  let weighted = 0;

  let totalWeight = 0;

  for (const component of components) {

    if (

      component.weight <= 0 ||

      !validBltiGrade(component.value)

    ) {

      continue;
    }

    weighted +=

      component.value *
      component.weight;

    totalWeight +=
      component.weight;

    result.componentsUsed.push(
      component.name
    );
  }

  if (totalWeight <= 0) {

    return result;
  }

  let grade =
    weighted / totalWeight;

  // Historical information may not
  // exceed its original seasonal weight.

  if (

    result.componentsUsed.includes(
      "historical"
    ) &&

    validBltiGrade(
      input.historicalGrade
    )

  ) {

    const effectiveHistoricalWeight =

      weights.historical /
      totalWeight;

    if (

      effectiveHistoricalWeight >
        weights.historical

    ) {

      const otherWeight =
        totalWeight -
        weights.historical;

      if (otherWeight > 0) {

        const otherGrade =

          (
            weighted -

            input.historicalGrade *
              weights.historical
          ) / otherWeight;

        grade =

          otherGrade *
            (1 - weights.historical) +

          input.historicalGrade *
            weights.historical;
      }
    }
  }

  const playableRatio =

    availability.expectedPlayableGames /

    availability.remainingFantasyGames;

  const availabilityMultiplier =

    availability.alreadyReflectedInGrades

      ? 1

      : playableRatio *
        availability.expectedWorkloadRatio;

  grade *= availabilityMultiplier;

  const evidence =
    input.generationalEvidence;

  const generational =

    evidence?.verified === true &&

    evidence.season === input.season &&

    Number.isInteger(
      evidence.currentSeasonGames
    ) &&

    evidence.currentSeasonGames >= 8 &&

    validBltiGrade(
      evidence.historicalBenchmarkPercentile
    ) &&

    evidence.historicalBenchmarkPercentile
      >= 99.9 &&

    validBltiGrade(
      evidence.currentSeasonDominanceGrade
    ) &&

    evidence.currentSeasonDominanceGrade
      >= 99.5 &&

    validBltiGrade(
      evidence.remainingSeasonProjectionGrade
    ) &&

    evidence.remainingSeasonProjectionGrade
      >= 99.5 &&

    availability.status === "healthy" &&

    playableRatio === 1 &&

    availability.expectedWorkloadRatio === 1;

  const corroborated =

    marketEligible &&

    input.market.confidence ===
      "corroborated" &&

    input.market.freshness === "fresh" &&

    input.projectionSources >= 2;

  if (!marketEligible) {

    result.issues.push(
      "Independent market consensus is unavailable."
    );
  }

  if (!corroborated) {

    result.issues.push(
      "Valuation has limited source corroboration."
    );
  }

  result.grade =

    generational &&
    corroborated &&
    grade >= 99.5

      ? 100

      : clampBltiGrade(
          Math.min(99.9, grade)
        );

  result.generational =
    result.grade === 100;

  result.classification =
    classifyBltiGrade(result.grade);

  result.status = "calculated";

  result.confidence =

    corroborated
      ? "corroborated"
      : "provisional";

  result.availabilityMultiplier =
    availabilityMultiplier;

  return result;
}
