
export const BLTI_ABSOLUTE_POLICY =
  Object.freeze({

    version: "3.0.0",

    leagueSize: 10,

    format: "redraft",

    receptionPoints: 1,

    passingTouchdownPoints: 6,

    minimumGrade: 0,

    maximumGrade: 100,

    decimalPlaces: 1,

    maximumTradeGap: 25,

    maximumPlayersPerSide: 3,

    minimumMarketSources: 2,

    maximumMarketAgeHours: 48,

    maximumFallbackAgeHours: 168,

    maximumStatisticalWeekLag: 1,

    maximumHistoricalWeight: 0.15,

    automaticMaximumNormalization: false,

    requireGenerationalEvidenceFor100: true,

    requireVerifiedPlayerIdentity: true,

    requireCurrentSeasonPlayerPool: true,

    allowRookiesWithoutHistoricalStats: true,

    resetValuationsEverySeason: true,

    productionEnabled: false,

    officialRulingsEnabled: false,
  });

export type BltiPosition =
  "QB" | "RB" | "WR" | "TE";

export type BltiSeasonPhase =

  | "offseason"

  | "preseason"

  | "early-season"

  | "midseason"

  | "late-season"

  | "playoffs"

  | "completed";

export type BltiWeights = {

  market: number;

  projection: number;

  performance: number;

  historical: number;
};

export function roundBltiGrade(
  value: number
): number {

  if (!Number.isFinite(value)) {

    throw new Error(
      "Invalid BLTI grade."
    );
  }

  return Math.round(
    (value + Number.EPSILON) * 10
  ) / 10;
}

export function formatBltiGrade(
  value: number
): string {

  return roundBltiGrade(value)
    .toFixed(1);
}

export function validBltiGrade(
  value: unknown
): value is number {

  return (

    typeof value === "number" &&

    Number.isFinite(value) &&

    value >= 0 &&

    value <= 100
  );
}

export function clampBltiGrade(
  value: number
): number {

  return roundBltiGrade(

    Math.max(
      0,
      Math.min(100, value)
    )
  );
}

export function getBltiSeasonWeights(

  phase: BltiSeasonPhase

): BltiWeights {

  switch (phase) {

    case "offseason":

    case "preseason":

      return {

        market: 0.45,

        projection: 0.40,

        performance: 0,

        historical: 0.15,
      };

    case "early-season":

      return {

        market: 0.40,

        projection: 0.30,

        performance: 0.20,

        historical: 0.10,
      };

    case "midseason":

      return {

        market: 0.35,

        projection: 0.25,

        performance: 0.35,

        historical: 0.05,
      };

    case "late-season":

    case "playoffs":

      return {

        market: 0.30,

        projection: 0.30,

        performance: 0.40,

        historical: 0,
      };

    case "completed":

      return {

        market: 0,

        projection: 0,

        performance: 0,

        historical: 0,
      };
  }
}

export function getBltiSeasonPhase(

  week: number,

  playoffStartWeek: number,

  finalWeek: number,

  preseason: boolean

): BltiSeasonPhase {

  if (

    !Number.isInteger(week) ||

    !Number.isInteger(playoffStartWeek) ||

    !Number.isInteger(finalWeek) ||

    week < 0 ||

    playoffStartWeek < 1 ||

    finalWeek < playoffStartWeek ||

    finalWeek > 20

  ) {

    throw new Error(
      "Invalid fantasy season calendar."
    );
  }

  if (week > finalWeek) {

    return "completed";
  }

  if (week === 0) {

    return preseason
      ? "preseason"
      : "offseason";
  }

  if (week >= playoffStartWeek) {

    return "playoffs";
  }

  if (week <= 4) {

    return "early-season";
  }

  if (week <= 10) {

    return "midseason";
  }

  return "late-season";
}

export function classifyBltiGrade(
  grade: number
): string {

  if (!validBltiGrade(grade)) {

    throw new Error(
      "Invalid player grade."
    );
  }

  if (grade === 100)
    return "Generational";

  if (grade >= 95)
    return "Season-defining";

  if (grade >= 90)
    return "Elite superstar";

  if (grade >= 80)
    return "Premier starter";

  if (grade >= 70)
    return "High-end starter";

  if (grade >= 60)
    return "Dependable starter";

  if (grade >= 50)
    return "Above-average starter";

  if (grade >= 40)
    return "Mid-tier starter";

  if (grade >= 30)
    return "Strong FLEX";

  if (grade >= 20)
    return "Rotational starter";

  if (grade >= 10)
    return "Bench depth";

  if (grade >= 5)
    return "Replacement level";

  if (grade > 0)
    return "Minimal fantasy value";

  return "No remaining redraft value";
}
