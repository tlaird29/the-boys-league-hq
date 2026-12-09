
import {
  roundBltiGrade,
} from "./blti-absolute-policy";

export type BltiSpecialPosition =
  "K" | "DEF";

export type BltiFullPosition =
  "QB" | "RB" | "WR" | "TE" |
  BltiSpecialPosition;

export const BLTI_SPECIAL_TEAMS_POLICY = {

  version: "1.0.0",

  maximumGrade: {
    K: 15,
    DEF: 20,
  },

  minimumProjectionSources: 2,

  maximumEvidenceAgeHours: 48,

  historicalCareerWeight: 0,

  weights: {

    K: {
      schedule: 0.20,
      projection: 0.30,
      performance: 0.20,
      replacement: 0.20,
      availability: 0.10,
    },

    DEF: {
      schedule: 0.35,
      projection: 0.25,
      performance: 0.20,
      replacement: 0.15,
      availability: 0.05,
    },
  },

  officialRulingsEnabled: false,

} as const;

export function normalizeBltiPosition(
  position: string
): BltiFullPosition | null {

  const value =
    position.trim().toUpperCase();

  if (
    [
      "DEF",
      "DST",
      "D/ST",
      "D",
    ].includes(value)
  ) {
    return "DEF";
  }

  if (
    [
      "QB",
      "RB",
      "WR",
      "TE",
      "K",
    ].includes(value)
  ) {
    return value as BltiFullPosition;
  }

  return null;
}

export function isBltiSpecialPosition(
  position: string
): position is BltiSpecialPosition {

  return position === "K" ||
    position === "DEF";
}

export function classifySpecialTeamsGrade(
  position: BltiSpecialPosition,
  grade: number
): string {

  if (!Number.isFinite(grade) || grade < 0) {
    throw new Error(
      "Invalid special teams grade."
    );
  }

  if (grade === 0)
    return "No remaining fantasy value";

  if (position === "K") {

    if (grade >= 12)
      return "Exceptional kicker";

    if (grade >= 8)
      return "Elite kicker";

    if (grade >= 5)
      return "Reliable starter";

    if (grade >= 2)
      return "Matchup-dependent starter";

    if (grade >= 0.5)
      return "Streaming option";

    return "Minimal fantasy utility";
  }

  if (grade >= 15)
    return "Exceptional defense";

  if (grade >= 10)
    return "Elite defense";

  if (grade >= 6)
    return "Reliable starter";

  if (grade >= 3)
    return "Matchup-dependent starter";

  if (grade >= 1)
    return "Streaming option";

  return "Minimal fantasy utility";
}

export function limitSpecialTeamsGrade(
  position: BltiSpecialPosition,
  grade: number
): number {

  if (!Number.isFinite(grade)) {
    throw new Error(
      "Invalid special teams grade."
    );
  }

  return roundBltiGrade(
    Math.max(
      0,
      Math.min(
        BLTI_SPECIAL_TEAMS_POLICY
          .maximumGrade[position],
        grade
      )
    )
  );
}
