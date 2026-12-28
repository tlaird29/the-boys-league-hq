
export type ProprietarySeasonPhase =
  | "offseason"
  | "preseason"
  | "early-season"
  | "midseason"
  | "late-season"
  | "playoffs";

export type ProprietaryWeights = {
  market: number;
  projection: number;
  performance: number;
  positionalDominance: number;
  workload: number;
};

export const BLTI_PROPRIETARY_POLICY = {
  version: "4.3.0-experimental",
  replacementScarcityCalibration: true,
  replacementScarcityPositions: ["QB", "TE"],
  replacementScarcityCurve: "smoothstep",
  replacementScarcityEliteAnchorRank: 5,
  lineupSettingsVerified: false,
  leagueSize: 10,
  receptionPoints: 1,
  passingTouchdownPoints: 6,
  format: "redraft",
  minimumGrade: 0,
  maximumGrade: 100,
  maximumTradeGap: 25,
  maximumPlayersPerSide: 3,
  minimumIndependentMarketSources: 3,
  singleMarketConfidenceMultiplier: 0.50,
  dualMarketConfidenceMultiplier: 0.75,
  maximumEvidenceAgeHours: 48,
  maximumOffseasonEvidenceAgeHours: 168,
  includeWaiverAdditionValues: false,
  fixedPositionalCaps: false,
  normalizeHighestPlayerTo100: false,
  historicalCalibrationVerified: false,
  officialRulingsEnabled: false,
} as const;

export function getProprietaryWeights(
  phase: ProprietarySeasonPhase
): ProprietaryWeights {
  switch (phase) {
    case "offseason":
    case "preseason":
      return {
        market: 0.35,
        projection: 0.30,
        performance: 0,
        positionalDominance: 0.25,
        workload: 0.10,
      };

    case "early-season":
      return {
        market: 0.30,
        projection: 0.25,
        performance: 0.10,
        positionalDominance: 0.25,
        workload: 0.10,
      };

    case "midseason":
      return {
        market: 0.25,
        projection: 0.20,
        performance: 0.20,
        positionalDominance: 0.25,
        workload: 0.10,
      };

    case "late-season":
    case "playoffs":
      return {
        market: 0.20,
        projection: 0.25,
        performance: 0.20,
        positionalDominance: 0.25,
        workload: 0.10,
      };
  }
}

export function getMarketConfidenceMultiplier(
  sourceCount: number
): number {
  if (!Number.isInteger(sourceCount) || sourceCount < 1) {
    return 0;
  }

  if (
    sourceCount >=
    BLTI_PROPRIETARY_POLICY.minimumIndependentMarketSources
  ) {
    return 1;
  }

  return sourceCount === 1
    ? BLTI_PROPRIETARY_POLICY.singleMarketConfidenceMultiplier
    : BLTI_PROPRIETARY_POLICY.dualMarketConfidenceMultiplier;
}

export function roundProprietaryGrade(
  value: number
): number {
  if (!Number.isFinite(value)) {
    throw new Error("Invalid proprietary grade.");
  }

  return Math.round(value * 10) / 10;
}

export function validProprietaryGrade(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

export function classifyProprietaryGrade(
  grade: number
): string {
  if (!validProprietaryGrade(grade)) {
    throw new Error("Invalid player valuation.");
  }

  if (grade === 100)
    return "Generational";

  if (grade >= 95)
    return "Season-defining";

  if (grade >= 85)
    return "Elite";

  if (grade >= 70)
    return "High-end starter";

  if (grade >= 55)
    return "Reliable starter";

  if (grade >= 40)
    return "Lower-end starter";

  if (grade >= 25)
    return "Roster depth";

  if (grade >= 10)
    return "Bench asset";

  if (grade > 0)
    return "Minimal fantasy value";

  return "No remaining redraft value";
}
