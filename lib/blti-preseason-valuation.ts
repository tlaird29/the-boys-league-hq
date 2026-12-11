import {
  determineBltiValuationSeason,
} from "./blti-annual-season-policy";

export type BltiPreseasonPosition =
  "QB" | "RB" | "WR" | "TE" | "DEF" | "K";

export type BltiPreseasonEvidence = {
  playerId: string;
  season: number;
  position: BltiPreseasonPosition;
  source: string;
  retrievedAt: string;
  redraftVerified: boolean;
  normalizedValue: number;
};

export const BLTI_PRESEASON_POLICY = {
  minimumSources: 2,
  preferredSources: 3,
  maximumEvidenceAgeHours: 168,

  maximumGrade: {
    RB: 95,
    WR: 95,
    TE: 95,
    QB: 80,
    DEF: 20,
    K: 15,
  },

  previousSeasonGradesAccepted: false,
  officialRulingsEnabled: false,
} as const;

export function calculateBltiPreseasonGrade(
  input: {
    playerId: string;
    season: number;
    position: BltiPreseasonPosition;
    evidence: readonly BltiPreseasonEvidence[];
    now?: Date;
  }
) {
  const now = input.now ?? new Date();

  const unavailable = (reason: string) => ({
    grade: null,
    sourceCount: 0,
    confidence: "unavailable" as const,
    reason,
    officialRulingsEnabled: false,
  });

  if (
    !input.playerId.trim() ||
    input.season !==
      determineBltiValuationSeason(now)
  ) {
    return unavailable(
      "Incorrect valuation season or player identity."
    );
  }

  const sources = new Map<
    string,
    BltiPreseasonEvidence
  >();

  for (const row of input.evidence) {
    const age =
      (
        now.getTime() -
        Date.parse(row.retrievedAt)
      ) / 3600000;

    const source =
      row.source.trim().toLowerCase();

    if (
      row.playerId !== input.playerId ||
      row.season !== input.season ||
      row.position !== input.position ||
      !source ||
      !row.redraftVerified ||
      !Number.isFinite(age) ||
      age < 0 ||
      age >
        BLTI_PRESEASON_POLICY
          .maximumEvidenceAgeHours ||
      !Number.isFinite(row.normalizedValue) ||
      row.normalizedValue < 0 ||
      row.normalizedValue > 100
    ) {
      continue;
    }

    const existing = sources.get(source);

    if (
      !existing ||
      Date.parse(row.retrievedAt) >
        Date.parse(existing.retrievedAt)
    ) {
      sources.set(source, row);
    }
  }

  const values = [...sources.values()]
    .map(row => row.normalizedValue)
    .sort((a, b) => a - b);

  if (
    values.length <
      BLTI_PRESEASON_POLICY.minimumSources
  ) {
    return unavailable(
      "Insufficient current-season redraft evidence."
    );
  }

  const middle =
    Math.floor(values.length / 2);

  const median =
    values.length % 2 === 0
      ? (
          values[middle - 1] +
          values[middle]
        ) / 2
      : values[middle];

  const maximum =
    BLTI_PRESEASON_POLICY
      .maximumGrade[input.position];

  const grade =
    Math.round(
      Math.min(maximum, median) * 10
    ) / 10;

  return {
    grade,
    sourceCount: values.length,
    confidence: "provisional" as const,
    reason:
      "Independent current-season preseason redraft valuation.",
    officialRulingsEnabled: false,
  };
}
