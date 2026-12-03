import {
  getAuthorizedYahooLeague,
} from "./yahoo-authorized-leagues";

import {
  nodes,
  field,
} from "./season-analysis";

export const YAHOO_SETTINGS_POLICY = Object.freeze({
  version: "1.1.0",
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
  if (value === undefined) return null;

  const normalized =
    value.trim().toLowerCase();

  if (
    normalized === "1" ||
    normalized === "true"
  ) {
    return true;
  }

  if (
    normalized === "0" ||
    normalized === "false"
  ) {
    return false;
  }

  return null;
}

function readBoolean(
  payload: unknown,
  key: string
): boolean | null {
  const matches = nodes(payload)
    .filter(node =>
      Object.prototype.hasOwnProperty.call(
        node,
        key
      )
    )
    .map(node => {
      const value = node[key];

      if (typeof value === "boolean") {
        return value;
      }

      if (
        typeof value === "number" ||
        typeof value === "string"
      ) {
        return booleanValue(String(value));
      }

      return null;
    });

  const known = matches.filter(
    (value): value is boolean =>
      value !== null
  );

  if (
    known.length === 0 ||
    new Set(known).size !== 1
  ) {
    return null;
  }

  return known[0];
}

export function extractYahooScoringModifiers(
  settings: unknown
) {
  const containers = nodes(settings)
    .filter(node =>
      Object.prototype.hasOwnProperty.call(
        node,
        "stat_modifiers"
      )
    )
    .map(node => node.stat_modifiers);

  const modifiers: {
    statId: string;
    value: number;
  }[] = [];

  const visited = new Set<object>();

  let invalidEntries = 0;

  for (const container of containers) {
    for (const node of nodes(container)) {
      if (visited.has(node)) {
        continue;
      }

      visited.add(node);

      if (
        !Object.prototype.hasOwnProperty.call(
          node,
          "stat_id"
        )
      ) {
        continue;
      }

      const rawId = node.stat_id;
      const rawValue = node.value;

      const statId =
        typeof rawId === "string" ||
        typeof rawId === "number"
          ? String(rawId).trim()
          : "";

      const numericValue =
        typeof rawValue === "number" ||
        (
          typeof rawValue === "string" &&
          rawValue.trim() !== ""
        )
          ? Number(rawValue)
          : NaN;

      if (
        statId === "" ||
        !Number.isFinite(numericValue)
      ) {
        invalidEntries++;
        continue;
      }

      modifiers.push({
        statId,
        value: numericValue,
      });
    }
  }

  const ids = modifiers.map(
    modifier => modifier.statId
  );

  const uniqueScoringModifiers =
    modifiers.length > 0 &&
    new Set(ids).size === ids.length;

  const issues: string[] = [];

  if (containers.length === 0) {
    issues.push(
      "No scoring modifier container was recognized."
    );
  } else if (modifiers.length === 0) {
    issues.push(
      "Scoring modifier containers were found, " +
      "but no supported numeric entries were extracted."
    );
  }

  if (invalidEntries > 0) {
    issues.push(
      `${invalidEntries} scoring entries were incomplete or invalid.`
    );
  }

  if (
    modifiers.length > 0 &&
    !uniqueScoringModifiers
  ) {
    issues.push(
      "Duplicate scoring modifier identifiers."
    );
  }

  return {
    modifiers,
    modifierCount: modifiers.length,
    containerCount: containers.length,
    invalidEntries,
    uniqueScoringModifiers,
    issues,
    scoringRulesFullyVerified: false,
    passingTouchdownPointsVerified: false,
    receptionPointsVerified: false,
  };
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

  const leagueFinished = readBoolean(
    metadata,
    "is_finished"
  );

  const playoffsEnabled = readBoolean(
    settings,
    "uses_playoff"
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

  if (scoringType !== "head") {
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

  const postseasonWeeks =
    playoffStartWeek !== null &&
    endWeek !== null &&
    endWeek >= playoffStartWeek
      ? endWeek - playoffStartWeek + 1
      : null;

  const boundariesVerified =
    issues.length === 0;

  const validCurrentWeek =
    currentWeek !== null &&
    startWeek !== null &&
    endWeek !== null &&
    currentWeek >= startWeek &&
    currentWeek <= endWeek;

  const completionStatus =
    leagueFinished === true
      ? "reported-finished"
      : leagueFinished === false
        ? "reported-in-progress"
        : "unknown";

  const completedThroughCandidate =
    boundariesVerified &&
    leagueFinished === true
      ? endWeek
      : boundariesVerified &&
          validCurrentWeek &&
          leagueFinished !== true &&
          currentWeek !== null
        ? Math.max(
            (startWeek ?? 1) - 1,
            currentWeek - 1
          )
        : null;

  const scoring =
    extractYahooScoringModifiers(settings);

  const eightTeamBracketCompatible =
    boundariesVerified &&
    numberOfPlayoffTeams === 8 &&
    postseasonWeeks === 3;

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
      postseasonWeeks,
      completionStatus,
      completedThroughCandidate,

      championshipWeekCandidate:
        boundariesVerified
          ? endWeek
          : null,

      championshipWeekVerified: false,
      completedThroughWeek: null,
      completedScoringWeeksVerified: false,
    },

    playoffConfiguration: {
      eightTeamBracketCompatible,

      expectedChampionshipRoundCounts:
        eightTeamBracketCompatible
          ? [4, 2, 1]
          : [],

      officialBracketVerified: false,
      consolationBracketVerified: false,
      championshipVerified: false,
    },

    scoring,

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