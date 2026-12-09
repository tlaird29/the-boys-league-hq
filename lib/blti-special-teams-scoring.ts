
import {
  roundBltiGrade,
} from "./blti-absolute-policy";

export type BltiKickerStats = {

  extraPointsMade: number;

  extraPointsMissed: number;

  fieldGoalsMade0to19: number;

  fieldGoalsMade20to29: number;

  fieldGoalsMade30to39: number;

  fieldGoalsMade40to49: number;

  fieldGoalsMade50Plus: number;

  fieldGoalsMissed0to19: number;

  fieldGoalsMissed20to29: number;

  fieldGoalsMissed30to39: number;

  fieldGoalsMissed40to49: number;

  fieldGoalsMissed50Plus: number;
};

export type BltiDefenseStats = {

  sacks: number;

  interceptions: number;

  fumbleRecoveries: number;

  defensiveTouchdowns: number;

  specialTeamsTouchdowns: number;

  safeties: number;

  blockedKicks: number;

  pointsAllowed0: number;

  pointsAllowed1to6: number;

  pointsAllowed7to13: number;

  pointsAllowed14to20: number;

  pointsAllowed21to27: number;

  pointsAllowed28to34: number;

  pointsAllowed35Plus: number;

  yardsAllowed0to99: number;

  yardsAllowed100to199: number;

  yardsAllowed200to299: number;

  yardsAllowed300to399: number;

  yardsAllowed400to499: number;

  yardsAllowed500Plus: number;
};

export type BltiCategoryScoring<T> =
  Partial<Record<keyof T, number>>;

export type BltiSpecialScoringSettings = {

  season: number;

  leagueKey: string;

  verified: boolean;

  complete: boolean;

  kicker:
    BltiCategoryScoring<BltiKickerStats>;

  defense:
    BltiCategoryScoring<BltiDefenseStats>;

  unsupportedScoringCategories: string[];
};

function scoreCategories<T extends object>(
  stats: T,
  scoring: BltiCategoryScoring<T>
): number {

  let points = 0;

  const keys = Object.keys(scoring) as (keyof T)[];

  for (const key of keys) {

    const coefficient = scoring[key];

    const value = stats[key];

    if (
      typeof coefficient !== "number" ||
      !Number.isFinite(coefficient) ||
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      throw new Error(
        `Invalid scoring category: ${String(key)}`
      );
    }

    points += value * coefficient;
  }

  return roundBltiGrade(points);
}

export function validateSpecialScoring(
  settings: BltiSpecialScoringSettings,
  season: number,
  leagueKey: string
): boolean {

  return (

    settings.verified &&

    settings.complete &&

    settings.season === season &&

    settings.leagueKey === leagueKey &&

    settings.unsupportedScoringCategories
      .length === 0 &&

    Object.keys(settings.kicker).length > 0 &&

    Object.keys(settings.defense).length > 0 &&

    [
      ...Object.values(settings.kicker),
      ...Object.values(settings.defense),
    ].every(
      value =>
        typeof value === "number" &&
        Number.isFinite(value)
    )
  );
}

export function calculateBltiKickerPoints(
  stats: BltiKickerStats,
  settings: BltiSpecialScoringSettings
): number {

  if (
    !validateSpecialScoring(
      settings,
      settings.season,
      settings.leagueKey
    )
  ) {
    throw new Error(
      "Unverified special teams scoring."
    );
  }

  return scoreCategories(
    stats,
    settings.kicker
  );
}

export function calculateBltiDefensePoints(
  stats: BltiDefenseStats,
  settings: BltiSpecialScoringSettings
): number {

  if (
    !validateSpecialScoring(
      settings,
      settings.season,
      settings.leagueKey
    )
  ) {
    throw new Error(
      "Unverified special teams scoring."
    );
  }

  return scoreCategories(
    stats,
    settings.defense
  );
}
