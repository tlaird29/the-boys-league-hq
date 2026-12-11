
export type BltiDefenseEvidenceFlags = {
  teamCount: number;
  recordCount: number;
  missingCategories: readonly string[];
  pointsAllowedVerified: boolean;
  extraPointReturnsVerified: boolean;
  touchdownClassificationVerified: boolean;
};

export function auditBltiDefenseScoring(
  evidence: BltiDefenseEvidenceFlags
) {
  const issues: string[] = [];

  if (evidence.teamCount !== 32) {
    issues.push(
      "All 32 NFL defenses required."
    );
  }

  if (
    !Number.isInteger(evidence.recordCount) ||
    evidence.recordCount < 32
  ) {
    issues.push(
      "Insufficient weekly defense records."
    );
  }

  if (evidence.missingCategories.length) {
    issues.push(
      "Missing statistics: " +
      evidence.missingCategories.join(", ")
    );
  }

  if (!evidence.pointsAllowedVerified) {
    issues.push(
      "Fantasy-compatible points allowed not verified."
    );
  }

  if (!evidence.extraPointReturnsVerified) {
    issues.push(
      "Defensive extra point returns not verified."
    );
  }

  if (
    !evidence.touchdownClassificationVerified
  ) {
    issues.push(
      "Defensive and special teams touchdown classification not verified."
    );
  }

  return {
    status:
      issues.length === 0
        ? "scoring-evidence-complete" as const
        : "blocked" as const,

    teamCount:
      evidence.teamCount,

    recordCount:
      evidence.recordCount,

    issues,

    scoringComplete:
      issues.length === 0,

    missingStatisticsDefaultToZero:
      false,

    historicalCalibrationVerified:
      false,

    officialRulingsEnabled:
      false,
  };
}
