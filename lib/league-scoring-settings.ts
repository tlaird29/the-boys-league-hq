
export const LEAGUE_SCORING_SETTINGS = {
  version: "2026.1",

  source: "commissioner-provided-settings",

  season: 2026,

  fractionalPoints: true,

  negativePoints: true,

  positionSpecificScoring: false,

  offense: {
    passingYard: 0.04,

    passingTouchdown: 6,

    interception: -1,

    passingAttempt: 0,

    completion: 0,

    incompletePass: 0,

    sackTaken: 0,

    pickSixThrown: 0,

    longCompletion: 0,

    longPassingTouchdown: 0,

    passingFirstDown: 0,

    rushingYard: 0.1,

    rushingTouchdown: 6,

    rushingAttempt: 0,

    longRun: 0,

    longRushingTouchdown: 0,

    rushingFirstDown: 0,

    reception: 1,

    receivingYard: 0.1,

    receivingTouchdown: 6,

    longReception: 0,

    longReceivingTouchdown: 0,

    receivingFirstDown: 0,

    returnTouchdown: 6,

    returnYard: 0,

    twoPointConversion: 2,

    fumble: 0,

    fumbleLost: -2,

    offensiveFumbleReturnTouchdown: 6,
  },

  kicking: {
    madeFieldGoalPerYard: 0.1,

    fixedFieldGoalPoints: 0,

    missedFieldGoal: 0,

    extraPointMade: 1,

    extraPointMissedEnabled: true,

    extraPointMissed: -1,
  },

  defense: {
    sack: 1,

    interception: 2,

    fumbleRecovery: 2,

    touchdown: 6,

    safety: 2,

    blockedKick: 2,

    returnTouchdown: 6,

    returnYard: 0,

    tackleForLoss: 1,

    fourthDownStop: 0,

    threeAndOut: 0,

    extraPointReturned: 2,

    defensiveYardsAllowedEnabled: false,

    pointsAllowed: [
      {
        minimum: 0,
        maximum: 0,
        points: 10,
      },
      {
        minimum: 1,
        maximum: 6,
        points: 7,
      },
      {
        minimum: 7,
        maximum: 13,
        points: 4,
      },
      {
        minimum: 14,
        maximum: 20,
        points: 1,
      },
      {
        minimum: 21,
        maximum: 27,
        points: 0,
      },
      {
        minimum: 28,
        maximum: 34,
        points: -1,
      },
      {
        minimum: 35,
        maximum: null,
        points: -4,
      },
    ],
  },

  verification: {
    commissionerScreenshotsProvided: true,

    displayedOffensiveSettingsConfirmed: true,

    displayedDefensiveSettingsConfirmed: true,

    extraPointMissedConfirmed: true,

    completeSettingsConfirmed: false,

    historicalSettingsConfirmed: false,

    statisticalReconciliationPassed: false,

    officialRulingsEnabled: false,
  },
} as const;

export function calculateDefensePointsAllowed(
  pointsAllowed: number
): number {
  if (
    !Number.isInteger(pointsAllowed) ||
    pointsAllowed < 0
  ) {
    throw new Error(
      "Invalid defensive points allowed."
    );
  }

  const tier =
    LEAGUE_SCORING_SETTINGS
      .defense
      .pointsAllowed
      .find(
        item =>
          pointsAllowed >= item.minimum &&
          (
            item.maximum === null ||
            pointsAllowed <= item.maximum
          )
      );

  if (!tier) {
    throw new Error(
      "Missing defensive scoring tier."
    );
  }

  return tier.points;
}

export function calculateMadeFieldGoalPoints(
  yards: number
): number {
  if (
    !Number.isInteger(yards) ||
    yards <= 0
  ) {
    throw new Error(
      "Invalid field goal distance."
    );
  }

  return Math.round(
    yards *
    LEAGUE_SCORING_SETTINGS
      .kicking
      .madeFieldGoalPerYard *
    100
  ) / 100;
}

export function calculateKickerPoints(
  madeFieldGoalDistances: readonly number[],
  extraPointsMade: number,
  extraPointsMissed: number
): number {
  if (
    !Number.isInteger(extraPointsMade) ||
    extraPointsMade < 0 ||
    !Number.isInteger(extraPointsMissed) ||
    extraPointsMissed < 0
  ) {
    throw new Error(
      "Invalid kicker statistics."
    );
  }

  const scoring =
    LEAGUE_SCORING_SETTINGS.kicking;

  const fieldGoalPoints =
    madeFieldGoalDistances.reduce(
      (total, yards) =>
        total +
        calculateMadeFieldGoalPoints(yards),
      0
    );

  const extraPointScore =
    extraPointsMade *
      scoring.extraPointMade +
    extraPointsMissed *
      scoring.extraPointMissed;

  return Math.round(
    (
      fieldGoalPoints +
      extraPointScore
    ) * 100
  ) / 100;
}
