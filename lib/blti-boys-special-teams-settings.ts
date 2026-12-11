
import type {
  BltiSpecialScoringSettings,
} from "./blti-special-teams-scoring";

export const BLTI_BOYS_SPECIAL_SCORING = {
  season: 2026,

  source:
    "Commissioner-provided Yahoo scoring screenshots",

  confirmedOn: "2026-12-11",

  scoringCategoriesVerified: true,

  futureSeasonSettingsVerified: false,

  automaticYahooVerification: false,

  officialRulingsEnabled: false,

  kicker: {
    fieldGoalsTotalYards: 0.1,
    extraPointsMade: 1,
    extraPointsMissed: -1,

    fieldGoalsMade0to19: 0,
    fieldGoalsMade20to29: 0,
    fieldGoalsMade30to39: 0,
    fieldGoalsMade40to49: 0,
    fieldGoalsMade50Plus: 0,

    fieldGoalsMissed0to19: 0,
    fieldGoalsMissed20to29: 0,
    fieldGoalsMissed30to39: 0,
    fieldGoalsMissed40to49: 0,
    fieldGoalsMissed50Plus: 0,
  },

  defense: {
    sacks: 1,
    interceptions: 2,
    fumbleRecoveries: 2,

    defensiveTouchdowns: 6,
    specialTeamsTouchdowns: 6,

    safeties: 2,
    blockedKicks: 2,

    tacklesForLoss: 1,
    extraPointsReturned: 2,

    pointsAllowed0: 10,
    pointsAllowed1to6: 7,
    pointsAllowed7to13: 4,
    pointsAllowed14to20: 1,
    pointsAllowed21to27: 0,
    pointsAllowed28to34: -1,
    pointsAllowed35Plus: -4,

    yardsAllowed0to99: 0,
    yardsAllowed100to199: 0,
    yardsAllowed200to299: 0,
    yardsAllowed300to399: 0,
    yardsAllowed400to499: 0,
    yardsAllowed500Plus: 0,
  },
} as const;

export function getBoysSpecialScoringSettings(
  season: number,
  leagueKey: string
): BltiSpecialScoringSettings {
  const verified =
    season === BLTI_BOYS_SPECIAL_SCORING.season &&
    leagueKey.trim().length > 0;

  return {
    season,
    leagueKey,

    verified,

    complete: verified,

    kicker: {
      ...BLTI_BOYS_SPECIAL_SCORING.kicker,
    },

    defense: {
      ...BLTI_BOYS_SPECIAL_SCORING.defense,
    },

    unsupportedScoringCategories:
      verified
        ? []
        : [
            "Season-specific scoring settings not verified.",
          ],
  };
}
