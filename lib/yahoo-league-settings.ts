import {
  getAuthorizedYahooLeague,
} from "./yahoo-authorized-leagues";

import {
  nodes,
  field,
} from "./season-analysis";

export const YAHOO_SETTINGS_POLICY =
  Object.freeze({
    version: "1.0.0",
    maximumFantasyApiRequests: 2,
    commissionerOnly: true,
    automaticRetries: false,
    historicalRetention: false,
    automaticRetrieval: false,
    publicationEnabled: false,
    fullSeasonRetrievalEnabled: false,
  });

function integer(
  value: string | undefined
): number | null {
  if (
    value === undefined ||
    !/^\d+$/.test(value)
  ) {
    return null;
  }

  const parsed = Number(value);

  return Number.isSafeInteger(parsed)
    ? parsed
    : null;
}

function booleanValue(
  value: string | undefined
): boolean | null {
  if (value === "1") return true;
  if (value === "0") return false;
  return null;
}

export function validateYahooLeagueSettings(
  leagueKey: string,
  metadata: unknown,
  settingsPayload: unknown
) {
  const authorized =
    getAuthorizedYahooLeague(leagueKey);

  if (!authorized) {
    throw new Error(
      "League is not authorized."
    );
  }

  const returnedKey =
    field(metadata, "league_key");

  const returnedSeason =
    integer(field(metadata, "season"));

  const returnedName =
    field(metadata, "name");

  if (
    returnedKey !== leagueKey ||
    returnedSeason !== authorized.season ||
    returnedName?.trim().toUpperCase() !==
      authorized.name.toUpperCase()
  ) {
    throw new Error(
      "Yahoo league identity mismatch."
    );
  }

  if (
    field(settingsPayload, "league_key") !==
    leagueKey
  ) {
    throw new Error(
      "Yahoo settings league identity mismatch."
    );
  }

  const settingsNodes = nodes(
    settingsPayload
  ).filter(
    item =>
      item.settings &&
      typeof item.settings === "object"
  );

  if (settingsNodes.length !== 1) {
    throw new Error(
      "Yahoo league settings could not be identified."
    );
  }

  const settings =
    settingsNodes[0].settings;

  const startWeek = integer(
    field(metadata, "start_week")
  );

  const endWeek = integer(
    field(metadata, "end_week")
  );

  const currentWeek = integer(
    field(metadata, "current_week")
  );

  const numberOfTeams = integer(
    field(metadata, "num_teams")
  );

  const leagueFinished = booleanValue(
    field(metadata, "is_finished")
  );

  const playoffsEnabled = booleanValue(
    field(settings, "uses_playoff")
  );

  const playoffStartWeek = integer(
    field(settings, "playoff_start_week")
  );

  const numberOfPlayoffTeams = integer(
    field(settings, "num_playoff_teams")
  );

  const scoringType =
    field(settings, "scoring_type") ?? null;

  const issues: string[] = [];

  if (numberOfTeams !== 10) {
    issues.push(
      "Expected ten fantasy teams."
    );
  }

  if (
    startWeek === null ||
    startWeek < 1 ||
    startWeek > authorized.maximumWeek
  ) {
    issues.push(
      "Starting week could not be verified."
    );
  }

  if (
    endWeek === null ||
    endWeek < 1 ||
    endWeek > authorized.maximumWeek
  ) {
    issues.push(
      "Ending week could not be verified."
    );
  }

  if (playoffsEnabled !== true) {
    issues.push(
      "Playoff configuration could not be verified."
    );
  }

  if (
    playoffStartWeek === null ||
    startWeek === null ||
    endWeek === null ||
    playoffStartWeek <= startWeek ||
    playoffStartWeek > endWeek
  ) {
    issues.push(
      "Playoff starting week is missing or invalid."
    );
  }

  if (
    numberOfPlayoffTeams === null ||
    numberOfPlayoffTeams < 2 ||
    numberOfPlayoffTeams > 10
  ) {
    issues.push(
      "Playoff team count could not be verified."
    );
  }

  if (
    scoringType !== "head"
  ) {
    issues.push(
      "Expected head-to-head scoring."
    );
  }

  const regularSeasonEndWeek =
    playoffStartWeek !== null &&
    startWeek !== null &&
    playoffStartWeek > startWeek
      ? playoffStartWeek - 1
      : null;

  const boundariesVerified =
    issues.length === 0;

  const scoringModifiers = nodes(settings)
    .filter(
      item =>
        item.stat_modifier &&
        typeof item.stat_modifier === "object"
    )
    .map(item => {
      const modifier = item.stat_modifier;

      const statId =
        field(modifier, "stat_id");

      const rawValue =
        field(modifier, "value");

      const value =
        rawValue !== undefined &&
        rawValue.trim() !== ""
          ? Number(rawValue)
          : NaN;

      return {
        statId: statId ?? "",
        value,
      };
    })
    .filter(
      item =>
        item.statId !== "" &&
        Number.isFinite(item.value)
    );

  const modifierIds =
    scoringModifiers.map(
      modifier => modifier.statId
    );

  const uniqueScoringModifiers =
    new Set(modifierIds).size ===
    modifierIds.length;

  const scoringModifierIssues: string[] =
    [];

  if (scoringModifiers.length === 0) {
    scoringModifierIssues.push(
      "Scoring modifiers were not available."
    );
  }

  if (!uniqueScoringModifiers) {
    scoringModifierIssues.push(
      "Duplicate scoring modifier identifiers."
    );
  }

  return {
    season: authorized.season,
    leagueKey,
    leagueName: authorized.name,

    status: boundariesVerified
      ? "settings-validated"
      : "partial",

    identityVerified: true,
    boundariesVerified,

    settings: {
      startWeek,
      endWeek,
      regularSeasonEndWeek,
      playoffStartWeek,
      numberOfTeams,
      numberOfPlayoffTeams,
      currentWeek,
      leagueFinished,
      playoffsEnabled,
      scoringType,

      championshipWeekCandidate:
        boundariesVerified
          ? endWeek
          : null,

      championshipWeekVerified: false,
      completedThroughWeek: null,
      completedScoringWeeksVerified: false,
    },

    scoring: {
      modifiers: scoringModifiers,
      modifierCount:
        scoringModifiers.length,
      uniqueScoringModifiers,

      issues: scoringModifierIssues,

      scoringRulesFullyVerified: false,
      passingTouchdownPointsVerified: false,
      receptionPointsVerified: false,
    },

    issues,

    restrictions: {
      historicalRetention: false,
      automaticRetrieval: false,
      publicationEnabled: false,
      fullSeasonRetrievalEnabled: false,
    },

    historicalDataWrites: 0,
  };
}