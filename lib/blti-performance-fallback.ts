export const BLTI_PERFORMANCE_FALLBACK_POLICY = {
  minimumRecordedGames: 3,
  maximumGrade: 99.9,
  evidenceMultiplier: 0.85,
  historicalCalibrationVerified: false,
  officialRulingsEnabled: false,
} as const;

export function calculateBltiPerformanceFallback(
  input: {
    identityVerified: boolean;
    recordedGames: number;
    positionalScore: number | null;
    injuryMultiplier: number | null;
    injuryTimelineVerified: boolean;
  }
) {
  const unavailable = (
    reason: string
  ) => ({
    grade: null,
    baselineGrade: null,
    reason,
    method: "unavailable",
    officialRulingsEnabled: false,
  });

  if (!input.identityVerified) {
    return unavailable(
      "Player identity not verified."
    );
  }

  if (
    input.injuryTimelineVerified &&
    input.injuryMultiplier === 0
  ) {
    return {
      grade: 0,
      baselineGrade: null,
      reason:
        "Confirmed unavailable for remaining fantasy season.",
      method: "confirmed-unavailable",
      officialRulingsEnabled: false,
    };
  }

  if (input.injuryMultiplier === null) {
    return unavailable(
      "Availability timeline unresolved."
    );
  }

  if (
    !Number.isFinite(
      input.injuryMultiplier
    ) ||
    input.injuryMultiplier < 0 ||
    input.injuryMultiplier > 1
  ) {
    return unavailable(
      "Invalid injury adjustment."
    );
  }

  if (
    !Number.isInteger(
      input.recordedGames
    ) ||
    input.recordedGames <
      BLTI_PERFORMANCE_FALLBACK_POLICY
        .minimumRecordedGames
  ) {
    return unavailable(
      "Insufficient recorded performance."
    );
  }

  if (
    typeof input.positionalScore !==
      "number" ||
    !Number.isFinite(
      input.positionalScore
    ) ||
    input.positionalScore < 0 ||
    input.positionalScore > 100
  ) {
    return unavailable(
      "Insufficient positional comparison evidence."
    );
  }

  const baselineGrade =
    Math.min(
      BLTI_PERFORMANCE_FALLBACK_POLICY
        .maximumGrade,
      input.positionalScore *
        BLTI_PERFORMANCE_FALLBACK_POLICY
          .evidenceMultiplier
    );

  const grade =
    Math.round(
      baselineGrade *
      input.injuryMultiplier *
      10
    ) / 10;

  return {
    grade,

    baselineGrade:
      Math.round(
        baselineGrade * 10
      ) / 10,

    reason:
      input.injuryMultiplier < 1
        ? "Performance-based valuation adjusted for expected time missed."
        : "Performance-based valuation without external market coverage.",

    method: "performance-only",

    officialRulingsEnabled: false,
  };
}