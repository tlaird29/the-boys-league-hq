export type NflPerformanceStats = {
  passingYards: number;
  passingTouchdowns: number;
  interceptions: number;
  rushingYards: number;
  rushingTouchdowns: number;
  receptions: number;
  receivingYards: number;
  receivingTouchdowns: number;
  fumblesLost: number;
  twoPointConversions: number;
};

export const BLTI_NFL_SCORING = {
  passingYards: 0.04,
  passingTouchdowns: 6,
  interceptions: -2,
  rushingYards: 0.1,
  rushingTouchdowns: 6,
  receptions: 1,
  receivingYards: 0.1,
  receivingTouchdowns: 6,
  fumblesLost: -2,
  twoPointConversions: 2,
} as const;

export function calculateNflFantasyPoints(
  stats: NflPerformanceStats
) {
  let points = 0;

  for (
    const key of Object.keys(
      BLTI_NFL_SCORING
    ) as (keyof NflPerformanceStats)[]
  ) {
    const value = stats[key];

    if (!Number.isFinite(value)) {
      throw new Error(
        `Invalid NFL statistic: ${key}`
      );
    }

    if (
      value < 0 &&
      ![
        "passingYards",
        "rushingYards",
        "receivingYards",
      ].includes(key)
    ) {
      throw new Error(
        `Negative counting statistic: ${key}`
      );
    }

    points += value * BLTI_NFL_SCORING[key];
  }

  return Math.round(points * 100) / 100;
}