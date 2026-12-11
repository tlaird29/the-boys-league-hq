export const BLTI_ANNUAL_SEASON_POLICY = {
  rolloverMonth: 3,
  maximumSnapshotAgeHours: 48,
  previousSeasonGradeCarryover: false,
  preseasonValuationEnabled: true,
  rookieEligibilityEnabled: true,
  officialRulingsEnabled: false,
} as const;

export function determineBltiValuationSeason(
  now = new Date()
): number {
  if (!Number.isFinite(now.getTime())) {
    throw new Error("Invalid valuation date.");
  }

  const year = now.getUTCFullYear();

  return now.getUTCMonth() + 1 <
    BLTI_ANNUAL_SEASON_POLICY.rolloverMonth
      ? year - 1
      : year;
}

export function determineBltiValuationPhase(
  throughWeek: number
) {
  if (
    !Number.isInteger(throughWeek) ||
    throughWeek < 0 ||
    throughWeek > 18
  ) {
    throw new Error("Invalid valuation week.");
  }

  return throughWeek === 0
    ? "preseason" as const
    : "regular-season" as const;
}

export function verifyBltiSeasonSnapshot(
  snapshot: {
    season: number;
    calculatedAt: string;
    throughWeek: number;
  },
  now = new Date()
) {
  const expectedSeason =
    determineBltiValuationSeason(now);

  const ageHours =
    (
      now.getTime() -
      Date.parse(snapshot.calculatedAt)
    ) / 3600000;

  const seasonMatches =
    snapshot.season === expectedSeason;

  const fresh =
    Number.isFinite(ageHours) &&
    ageHours >= 0 &&
    ageHours <=
      BLTI_ANNUAL_SEASON_POLICY
        .maximumSnapshotAgeHours;

  const validWeek =
    Number.isInteger(snapshot.throughWeek) &&
    snapshot.throughWeek >= 0 &&
    snapshot.throughWeek <= 18;

  return {
    valid: seasonMatches && fresh && validWeek,
    expectedSeason,
    seasonMatches,
    fresh,
    validWeek,
    previousSeasonGradeCarryover: false,
    officialRulingsEnabled: false,
  };
}
