
import {
  LEAGUE_SCORING_SETTINGS,
  calculateDefensePointsAllowed,
} from "./league-scoring-settings";

export type DefenseGameStatistics = {
  teamId: string;

  season: number;

  week: number;

  fantasyPointsAllowed: number;

  sacks: number;

  interceptions: number;

  fumbleRecoveries: number;

  defensiveTouchdowns: number;

  safeties: number;

  blockedKicks: number;

  returnTouchdowns: number;

  tacklesForLoss: number;

  extraPointsReturned: number;
};

function round(value: number) {
  return Math.round(
    value * 100
  ) / 100;
}

export function calculateBoysDefenseScore(
  game: DefenseGameStatistics
) {
  if (
    !game.teamId.trim() ||
    !Number.isInteger(game.season) ||
    game.season < 2020 ||
    !Number.isInteger(game.week) ||
    game.week < 1 ||
    game.week > 24
  ) {
    throw new Error(
      "Invalid defensive game identity."
    );
  }

  const counts = [
    game.fantasyPointsAllowed,
    game.sacks,
    game.interceptions,
    game.fumbleRecoveries,
    game.defensiveTouchdowns,
    game.safeties,
    game.blockedKicks,
    game.returnTouchdowns,
    game.tacklesForLoss,
    game.extraPointsReturned,
  ];

  if (
    counts.some(
      value =>
        !Number.isInteger(value) ||
        value < 0
    )
  ) {
    throw new Error(
      "Invalid defensive statistics."
    );
  }

  const scoring =
    LEAGUE_SCORING_SETTINGS.defense;

  const pointsAllowed =
    calculateDefensePointsAllowed(
      game.fantasyPointsAllowed
    );

  const breakdown = {
    pointsAllowed,

    sacks:
      game.sacks *
      scoring.sack,

    interceptions:
      game.interceptions *
      scoring.interception,

    fumbleRecoveries:
      game.fumbleRecoveries *
      scoring.fumbleRecovery,

    defensiveTouchdowns:
      game.defensiveTouchdowns *
      scoring.touchdown,

    safeties:
      game.safeties *
      scoring.safety,

    blockedKicks:
      game.blockedKicks *
      scoring.blockedKick,

    returnTouchdowns:
      game.returnTouchdowns *
      scoring.returnTouchdown,

    tacklesForLoss:
      game.tacklesForLoss *
      scoring.tackleForLoss,

    extraPointsReturned:
      game.extraPointsReturned *
      scoring.extraPointReturned,
  };

  const points =
    round(
      Object.values(breakdown).reduce(
        (total, value) =>
          total + value,
        0
      )
    );

  const seasonSettingsConfirmed =
    game.season ===
    LEAGUE_SCORING_SETTINGS.season;

  const issues: string[] = [];

  if (!seasonSettingsConfirmed) {
    issues.push(
      "Historical defensive scoring settings have not been confirmed."
    );
  }

  issues.push(
    "Fantasy points allowed must be reconciled against Yahoo scoring definitions."
  );

  issues.push(
    "Defensive and return touchdowns must be classified without duplication."
  );

  issues.push(
    "Sack and tackle-for-loss classification must be reconciled against league scoring."
  );

  return {
    teamId: game.teamId,

    season: game.season,

    week: game.week,

    points,

    breakdown,

    scoringVersion:
      LEAGUE_SCORING_SETTINGS.version,

    seasonSettingsConfirmed,

    provisional: true,

    scoringReconciled: false,

    readyForOfficialValuation: false,

    officialRulingsEnabled: false,

    issues,
  };
}

export function calculateBoysDefensePoints(
  game: DefenseGameStatistics
) {
  return calculateBoysDefenseScore(
    game
  ).points;
}
