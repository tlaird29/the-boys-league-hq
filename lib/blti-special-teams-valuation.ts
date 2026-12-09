
import {
  validBltiGrade,
} from "./blti-absolute-policy";

import {
  medianBltiNumber,
} from "./blti-market-consensus";

import {
  BLTI_SPECIAL_TEAMS_POLICY,
  classifySpecialTeamsGrade,
  limitSpecialTeamsGrade,
  type BltiSpecialPosition,
} from "./blti-special-teams-policy";

export type BltiSpecialProjection = {

  source: string;

  independenceGroup: string;

  playerId: string;

  season: number;

  position: BltiSpecialPosition;

  capturedAt: string;

  sourceAuthorized: boolean;

  identityVerified: boolean;

  scoringVerified: boolean;

  remainingGames: number;

  projectedPoints: number;
};

export type BltiSpecialValuationInput = {

  playerId: string;

  season: number;

  position: BltiSpecialPosition;

  identityVerified: boolean;

  currentSeasonPoolVerified: boolean;

  eligible: boolean;

  evidenceVerified: boolean;

  evidenceCapturedAt: string;

  remainingGames: number;

  expectedPlayableGames: number;

  scheduleGrade: number;

  performanceGrade: number | null;

  availabilityGrade: number;

  waiverPointsPerGame: number[];

  waiverPoolVerified: boolean;

  exceptionalPointsAboveReplacement:
    number;

  projections:
    readonly BltiSpecialProjection[];

  now?: number;
};

export function calculateBltiSpecialValue(
  input: BltiSpecialValuationInput
) {

  const now =
    input.now ?? Date.now();

  const unavailable = (
    reason: string
  ) => ({

    playerId: input.playerId,

    season: input.season,

    position: input.position,

    grade: null,

    classification: null,

    status: "unavailable" as const,

    confidence: "unavailable" as const,

    projectedPointsPerGame: null,

    replacementPointsPerGame: null,

    pointsAboveReplacement: null,

    sourceCount: 0,

    issues: [reason],

    officialRulingsEnabled: false,
  });

  const evidenceAge =
    (now -
      Date.parse(input.evidenceCapturedAt))
      / 3600000;

  if (

    !input.playerId.trim() ||

    !Number.isInteger(input.season) ||

    input.season < 2020 ||

    input.season > 2100 ||

    !["K", "DEF"].includes(input.position) ||

    !input.identityVerified ||

    !input.currentSeasonPoolVerified ||

    !input.evidenceVerified ||

    !Number.isFinite(evidenceAge) ||

    evidenceAge < 0 ||

    evidenceAge > 48 ||

    !Number.isInteger(input.remainingGames) ||

    input.remainingGames < 0 ||

    input.remainingGames > 20 ||

    !Number.isFinite(
      input.expectedPlayableGames
    ) ||

    input.expectedPlayableGames < 0 ||

    input.expectedPlayableGames >
      input.remainingGames

  ) {

    return unavailable(
      "Invalid or unverified player evidence."
    );
  }

  if (
    !input.eligible ||
    input.remainingGames === 0 ||
    input.expectedPlayableGames === 0
  ) {

    return {

      ...unavailable(""),

      grade: 0,

      classification:
        "No remaining fantasy value",

      status: "calculated" as const,

      confidence: "provisional" as const,

      issues: [],
    };
  }

  if (

    !input.waiverPoolVerified ||

    input.waiverPointsPerGame.length < 3 ||

    input.waiverPointsPerGame.some(
      value => !Number.isFinite(value)
    ) ||

    !validBltiGrade(input.scheduleGrade) ||

    !validBltiGrade(input.availabilityGrade) ||

    (
      input.performanceGrade !== null &&
      !validBltiGrade(input.performanceGrade)
    ) ||

    !Number.isFinite(
      input.exceptionalPointsAboveReplacement
    ) ||

    input.exceptionalPointsAboveReplacement <= 0

  ) {

    return unavailable(
      "Missing replacement or performance evidence."
    );
  }

  const groups = new Map<
    string,
    BltiSpecialProjection
  >();

  const conflicts = new Set<string>();

  for (const row of input.projections) {

    const captured =
      Date.parse(row.capturedAt);

    const age =
      (now - captured) / 3600000;

    if (

      row.playerId !== input.playerId ||

      row.season !== input.season ||

      row.position !== input.position ||

      !row.source.trim() ||

      !row.independenceGroup.trim() ||

      !row.sourceAuthorized ||

      !row.identityVerified ||

      !row.scoringVerified ||

      !Number.isFinite(age) ||

      age < 0 ||

      age > 48 ||

      row.remainingGames !==
        input.remainingGames ||

      !Number.isFinite(row.projectedPoints)

    ) {
      continue;
    }

    const previous =
      groups.get(row.independenceGroup);

    if (
      !previous ||
      captured > Date.parse(
        previous.capturedAt
      )
    ) {

      groups.set(
        row.independenceGroup,
        row
      );

      conflicts.delete(
        row.independenceGroup
      );

    } else if (

      captured ===
        Date.parse(previous.capturedAt) &&

      row.projectedPoints !==
        previous.projectedPoints

    ) {

      conflicts.add(
        row.independenceGroup
      );
    }
  }

  for (const group of conflicts) {
    groups.delete(group);
  }

  const projections =
    [...groups.values()];

  if (projections.length === 0) {

    return unavailable(
      "No eligible special teams projections."
    );
  }

  const projectedPointsPerGame =
    medianBltiNumber(

      projections.map(

        row =>
          row.projectedPoints /
          row.remainingGames
      )
    );

  // Use the three strongest available
  // replacements rather than the entire
  // waiver pool's average.

  const replacementPointsPerGame =
    medianBltiNumber(

      [...input.waiverPointsPerGame]

        .sort((a, b) => b - a)

        .slice(0, 3)
    );

  const pointsAboveReplacement =
    Math.max(
      0,
      projectedPointsPerGame -
        replacementPointsPerGame
    );

  const replacementStrength =
    Math.min(

      1,

      pointsAboveReplacement /

        input.exceptionalPointsAboveReplacement
    );

  const weights =
    BLTI_SPECIAL_TEAMS_POLICY
      .weights[input.position];

  const components = [

    {
      value: input.scheduleGrade / 100,
      weight: weights.schedule,
    },

    {
      value: replacementStrength,
      weight: weights.projection,
    },

    {
      value:
        input.performanceGrade === null
          ? null
          : input.performanceGrade / 100,
      weight: weights.performance,
    },

    {
      value: replacementStrength,
      weight: weights.replacement,
    },

    {
      value: input.availabilityGrade / 100,
      weight: weights.availability,
    },
  ];

  let weighted = 0;

  let totalWeight = 0;

  for (const component of components) {

    if (component.value === null) {
      continue;
    }

    weighted +=
      component.value *
      component.weight;

    totalWeight += component.weight;
  }

  const maximum =
    BLTI_SPECIAL_TEAMS_POLICY
      .maximumGrade[input.position];

  // A readily replaceable player
  // cannot earn an elite trade grade.

  const replacementCeiling =
    0.15 + 0.85 * replacementStrength;

  const playableRatio =
    input.expectedPlayableGames /
    input.remainingGames;

  const grade =
    limitSpecialTeamsGrade(

      input.position,

      maximum *

      Math.min(
        weighted / totalWeight,
        replacementCeiling
      ) *

      playableRatio
    );

  const corroborated =
    projections.length >=

      BLTI_SPECIAL_TEAMS_POLICY
        .minimumProjectionSources;

  return {

    playerId: input.playerId,

    season: input.season,

    position: input.position,

    grade,

    classification:
      classifySpecialTeamsGrade(
        input.position,
        grade
      ),

    status: "calculated" as const,

    confidence:
      corroborated
        ? "corroborated" as const
        : "provisional" as const,

    projectedPointsPerGame,

    replacementPointsPerGame,

    pointsAboveReplacement,

    sourceCount: projections.length,

    issues:
      corroborated
        ? []
        : ["Limited projection corroboration."],

    officialRulingsEnabled: false,
  };
}
