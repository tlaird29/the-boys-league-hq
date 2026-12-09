
import {
  clampBltiGrade,
  validBltiGrade,
} from "./blti-absolute-policy";

import type {
  BltiMarketConsensus,
} from "./blti-market-consensus";

export const BLTI_MARKET_ANCHORS = [
  { rank: 1, grade: 95 },
  { rank: 3, grade: 92 },
  { rank: 5, grade: 89 },
  { rank: 10, grade: 83 },
  { rank: 15, grade: 77 },
  { rank: 20, grade: 71 },
  { rank: 30, grade: 61 },
  { rank: 40, grade: 51 },
  { rank: 50, grade: 42 },
  { rank: 65, grade: 32 },
  { rank: 80, grade: 24 },
  { rank: 100, grade: 16 },
  { rank: 125, grade: 10 },
  { rank: 150, grade: 6 },
  { rank: 200, grade: 2 },
  { rank: 300, grade: 0 },
] as const;

export function gradeBltiMarketRank(
  rank: number
): number {

  if (
    !Number.isFinite(rank) ||
    rank < 1
  ) {
    throw new Error(
      "Invalid consensus market rank."
    );
  }

  const anchors =
    BLTI_MARKET_ANCHORS;

  for (
    let i = 1;
    i < anchors.length;
    i++
  ) {

    const lower = anchors[i - 1];
    const upper = anchors[i];

    if (rank <= upper.rank) {

      const progress =
        (rank - lower.rank) /
        (upper.rank - lower.rank);

      return clampBltiGrade(
        lower.grade +
        progress *
        (upper.grade - lower.grade)
      );
    }
  }

  return 0;
}

export function calculateBltiMarketGrade(
  consensus: BltiMarketConsensus,

  absoluteStrengthGrade:
    number | null = null

): number | null {

  if (
    consensus.medianRank === null ||
    consensus.sourceCount < 1 ||
    consensus.freshness === "unavailable"
  ) {
    return null;
  }

  const rankGrade =
    gradeBltiMarketRank(
      consensus.medianRank
    );

  if (
    !validBltiGrade(
      absoluteStrengthGrade
    )
  ) {
    return rankGrade;
  }

  // Absolute production expectations
  // influence the grade without
  // forcing the highest player to 100.

  return clampBltiGrade(
    Math.min(
      99.9,
      rankGrade * 0.65 +
      absoluteStrengthGrade * 0.35
    )
  );
}
