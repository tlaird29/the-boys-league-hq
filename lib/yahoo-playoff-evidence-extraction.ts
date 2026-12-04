import {
  evaluateOfficialPlayoffEvidence,
  type OfficialPostseasonMatchup,
  type OfficialPlayoffEvidenceInput,
} from "./yahoo-official-playoff-evidence";

export const YAHOO_PLAYOFF_EXTRACTION_POLICY =
  Object.freeze({
    version: "1.1.0",
    sourceSchemaVerified: false,
    requireExplicitLeagueIdentity: true,
    requireExplicitWeek: true,
    requireExplicitBracket: true,
    requireOfficialWinner: true,
    requireCompletedMatchup: true,
    allowProjectedScores: false,
    allowInferredWinner: false,
    allowInferredBracket: false,
    liveRetrievalEnabled: false,
    historicalRetention: false,
    publicationEnabled: false,
  });

type JsonObject = Record<string, unknown>;

function object(
  value: unknown
): JsonObject | null {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
    ? value as JsonObject
    : null;
}

function collectObjects(
  value: unknown
): JsonObject[] {
  const output: JsonObject[] = [];
  const visited = new Set<object>();

  function walk(current: unknown) {
    if (
      !current ||
      typeof current !== "object" ||
      visited.has(current)
    ) {
      return;
    }

    visited.add(current);

    if (Array.isArray(current)) {
      current.forEach(walk);
      return;
    }

    const record = current as JsonObject;

    output.push(record);
    Object.values(record).forEach(walk);
  }

  walk(value);

  return output;
}

function scalarValues(
  value: unknown,
  key: string
): string[] {
  return [
    ...new Set(
      collectObjects(value)
        .map(record => record[key])
        .filter(
          (entry): entry is string | number =>
            typeof entry === "string" ||
            typeof entry === "number"
        )
        .map(entry => String(entry).trim())
    ),
  ];
}

function uniqueScalar(
  value: unknown,
  key: string
): string | null {
  const values = scalarValues(value, key);

  return values.length === 1 &&
    values[0] !== ""
    ? values[0]
    : null;
}

function directScalar(
  value: JsonObject,
  key: string
): string | null {
  const entry = value[key];

  if (
    typeof entry !== "string" &&
    typeof entry !== "number"
  ) {
    return null;
  }

  return String(entry).trim() || null;
}

function parseScore(
  value: string | null
): number | null {
  if (
    value === null ||
    !/^-?\d+(?:\.\d+)?$/.test(value)
  ) {
    return null;
  }

  const score = Number(value);

  return Number.isFinite(score)
    ? score
    : null;
}

function namedObjects(
  value: unknown,
  key: string
): unknown[] {
  const results: unknown[] = [];
  const seen = new Set<object>();

  for (const record of collectObjects(value)) {
    const candidate = record[key];

    if (
      candidate &&
      typeof candidate === "object" &&
      !seen.has(candidate)
    ) {
      seen.add(candidate);
      results.push(candidate);
    }
  }

  return results;
}

function verifyCompletion(
  raw: JsonObject
) {
  const hasStatus =
    Object.prototype.hasOwnProperty.call(
      raw,
      "status"
    );

  const hasCompletedFlag =
    Object.prototype.hasOwnProperty.call(
      raw,
      "is_completed"
    );

  const status =
    directScalar(raw, "status");

  const completedFlag =
    directScalar(raw, "is_completed");

  const positiveEvidence =
    status === "postevent" ||
    completedFlag === "1";

  const conflictingEvidence =
    (
      hasStatus &&
      status !== "postevent"
    ) ||
    (
      hasCompletedFlag &&
      completedFlag !== "1"
    );

  const completed =
    positiveEvidence &&
    !conflictingEvidence;

  let issue: string | null = null;

  if (!completed) {
    if (
      positiveEvidence &&
      conflictingEvidence
    ) {
      issue =
        "conflicting completion indicators.";
    } else if (
      !hasStatus &&
      !hasCompletedFlag
    ) {
      issue =
        "completion indicators are missing.";
    } else {
      issue =
        "completed scoring is unverified.";
    }
  }

  return {
    completed,
    issue,
  };
}

export type YahooPostseasonWeekInput = {
  leagueKey: string;
  week: number;
  payload: unknown;
};

export function extractYahooPostseasonWeek(
  input: YahooPostseasonWeekInput
) {
  const issues: string[] = [];

  const matchups: OfficialPostseasonMatchup[] = [];

  const leagueKeys = scalarValues(
    input.payload,
    "league_key"
  );

  const leagueIdentityVerified =
    leagueKeys.length === 1 &&
    leagueKeys[0] === input.leagueKey &&
    /^\d+\.l\.\d+$/.test(input.leagueKey);

  if (!leagueIdentityVerified) {
    issues.push(
      "Missing or conflicting league identity."
    );
  }

  if (
    !Number.isInteger(input.week) ||
    input.week < 1 ||
    input.week > 18
  ) {
    issues.push("Invalid requested week.");
  }

  const scoreboards = namedObjects(
    input.payload,
    "scoreboard"
  );

  const scoreboard =
    scoreboards.length === 1
      ? scoreboards[0]
      : null;

  if (!scoreboard) {
    issues.push(
      "Missing or ambiguous scoreboard."
    );
  }

  const scoreboardWeek = scoreboard
    ? uniqueScalar(scoreboard, "week")
    : null;

  const weekVerified =
    scoreboardWeek === String(input.week);

  if (!weekVerified) {
    issues.push(
      "Scoreboard week could not be verified."
    );
  }

  const rawMatchups = scoreboard
    ? namedObjects(scoreboard, "matchup")
    : [];

  if (rawMatchups.length === 0) {
    issues.push(
      "No postseason matchups were returned."
    );
  }

  const observedTeams = new Set<string>();

  for (
    let index = 0;
    index < rawMatchups.length;
    index++
  ) {
    const raw = object(rawMatchups[index]);

    const label = `Matchup ${index + 1}`;

    if (!raw) {
      issues.push(
        `${label}: invalid matchup structure.`
      );

      continue;
    }

    const matchupWeek =
      directScalar(raw, "week");

    if (
      matchupWeek !== String(input.week)
    ) {
      issues.push(
        `${label}: missing or conflicting week.`
      );

      continue;
    }

    const playoffFlag =
      directScalar(raw, "is_playoffs");

    const consolationFlag =
      directScalar(raw, "is_consolation");

    let bracket:
      OfficialPostseasonMatchup["bracket"] =
        "unknown";

    if (
      playoffFlag === "1" &&
      consolationFlag === "0"
    ) {
      bracket = "championship";
    } else if (
      (
        playoffFlag === "0" ||
        playoffFlag === "1"
      ) &&
      consolationFlag === "1"
    ) {
      bracket = "consolation";
    }

    if (bracket === "unknown") {
      issues.push(
        `${label}: explicit bracket evidence is missing or invalid.`
      );
    }

    const completion =
      verifyCompletion(raw);

    const completed =
      completion.completed;

    if (completion.issue) {
      issues.push(
        `${label}: ${completion.issue}`
      );
    }

    // Yahoo may place teams inside numbered
    // objects rather than a direct teams property.
    // Search the entire matchup, matching the
    // established season-analysis parser.

    const rawTeams = namedObjects(
      raw,
      "team"
    );

    if (rawTeams.length !== 2) {
      issues.push(
        `${label}: exactly two teams are required; ` +
        `${rawTeams.length} team objects found.`
      );

      continue;
    }

    const teamKeys: string[] = [];
    const scores: number[] = [];

    for (const team of rawTeams) {
      const key =
        uniqueScalar(team, "team_key");

      const points = namedObjects(
        team,
        "team_points"
      );

      const score =
        points.length === 1
          ? parseScore(
              uniqueScalar(
                points[0],
                "total"
              )
            )
          : null;

      const prefix =
        `${input.leagueKey}.t.`;

      if (
        !key ||
        !key.startsWith(prefix) ||
        !/^\d+$/.test(
          key.slice(prefix.length)
        )
      ) {
        issues.push(
          `${label}: invalid or missing team identity.`
        );

        continue;
      }

      if (score === null) {
        issues.push(
          `${label}: invalid or missing actual score.`
        );

        continue;
      }

      const coverageTypes =
        scalarValues(
          points[0],
          "coverage_type"
        );

      if (
        coverageTypes.length > 0 &&
        (
          coverageTypes.length !== 1 ||
          coverageTypes[0] !== "week"
        )
      ) {
        issues.push(
          `${label}: actual score coverage is not weekly.`
        );

        continue;
      }

      const scoreWeeks =
        scalarValues(points[0], "week");

      if (
        scoreWeeks.length > 0 &&
        (
          scoreWeeks.length !== 1 ||
          scoreWeeks[0] !== String(input.week)
        )
      ) {
        issues.push(
          `${label}: actual score week conflicts with matchup week.`
        );

        continue;
      }

      teamKeys.push(key);
      scores.push(score);
    }

    if (
      teamKeys.length !== 2 ||
      scores.length !== 2 ||
      teamKeys[0] === teamKeys[1]
    ) {
      issues.push(
        `${label}: incomplete team evidence.`
      );

      continue;
    }

    for (const key of teamKeys) {
      if (observedTeams.has(key)) {
        issues.push(
          `${label}: duplicate weekly team appearance.`
        );
      }

      observedTeams.add(key);
    }

    const winner =
      directScalar(
        raw,
        "winner_team_key"
      );

    const officialWinnerTeamKey =
      winner && teamKeys.includes(winner)
        ? winner
        : null;

    if (
      bracket === "championship" &&
      officialWinnerTeamKey === null
    ) {
      issues.push(
        `${label}: official winner evidence is missing or invalid.`
      );
    }

    if (
      winner !== null &&
      officialWinnerTeamKey === null
    ) {
      issues.push(
        `${label}: official winner is not a participant.`
      );
    }

    if (officialWinnerTeamKey !== null) {
      const winnerIndex =
        teamKeys.indexOf(
          officialWinnerTeamKey
        );

      const opponentIndex =
        winnerIndex === 0 ? 1 : 0;

      if (
        scores[winnerIndex] <
        scores[opponentIndex]
      ) {
        issues.push(
          `${label}: official winner conflicts with scores.`
        );
      }
    }

    matchups.push({
      week: input.week,
      leagueKey: input.leagueKey,
      teamKeys,
      scores,
      completed,
      bracket,
      officialWinnerTeamKey,
    });
  }

  const evidenceComplete =
    leagueIdentityVerified &&
    weekVerified &&
    rawMatchups.length > 0 &&
    matchups.length === rawMatchups.length &&
    issues.length === 0;

  return {
    week: input.week,
    leagueIdentityVerified,
    weekVerified,
    evidenceComplete,

    observedMatchupCount:
      rawMatchups.length,

    extractedMatchupCount:
      matchups.length,

    championshipMatchupCount:
      matchups.filter(
        matchup =>
          matchup.bracket === "championship"
      ).length,

    consolationMatchupCount:
      matchups.filter(
        matchup =>
          matchup.bracket === "consolation"
      ).length,

    matchups,

    issues: [...new Set(issues)],

    sourceSchemaVerified: false,
    liveYahooEvidenceVerified: false,
    historicalRetention: false,
    publicationEnabled: false,
    yahooRequests: 0,
    databaseWrites: 0,
  };
}

export type YahooPostseasonExtractionInput =
  Omit<
    OfficialPlayoffEvidenceInput,
    "completedWeeks" | "matchups"
  > & {
    weeks: readonly YahooPostseasonWeekInput[];
  };

export function reconcileYahooPostseasonPayloads(
  input: YahooPostseasonExtractionInput
) {
  const issues: string[] = [];

  const expectedWeeks = [
    input.playoffStartWeek,
    input.playoffStartWeek + 1,
    input.playoffStartWeek + 2,
  ];

  const suppliedWeeks =
    input.weeks.map(entry => entry.week);

  if (
    suppliedWeeks.length !== 3 ||
    new Set(suppliedWeeks).size !== 3 ||
    !expectedWeeks.every(
      week => suppliedWeeks.includes(week)
    )
  ) {
    issues.push(
      "Exactly three distinct postseason weeks are required."
    );
  }

  if (
    input.weeks.some(
      entry =>
        entry.leagueKey !== input.leagueKey
    )
  ) {
    issues.push(
      "Postseason payload league mismatch."
    );
  }

  const extracted = input.weeks.map(
    extractYahooPostseasonWeek
  );

  for (const week of extracted) {
    issues.push(
      ...week.issues.map(
        issue => `Week ${week.week}: ${issue}`
      )
    );
  }

  const validation =
    evaluateOfficialPlayoffEvidence({
      leagueKey: input.leagueKey,

      leagueIdentityVerified:
        input.leagueIdentityVerified &&
        extracted.every(
          week => week.leagueIdentityVerified
        ),

      playoffStartWeek:
        input.playoffStartWeek,

      leagueEndWeek:
        input.leagueEndWeek,

      numberOfPlayoffTeams:
        input.numberOfPlayoffTeams,

      regularSeasonTeamKeys:
        input.regularSeasonTeamKeys,

      completedWeeks:
        extracted
          .filter(
            week => week.evidenceComplete
          )
          .map(week => week.week),

      matchups:
        extracted.flatMap(
          week => week.matchups
        ),
    });

  const allIssues = [
    ...new Set([
      ...issues,
      ...validation.issues,
    ]),
  ];

  const evidenceReconciled =
    allIssues.length === 0 &&
    validation.evidenceReconciled;

  return {
    ...validation,

    status: evidenceReconciled
      ? "evidence-reconciled"
      : "unverified",

    evidenceReconciled,

    issues: allIssues,

    championshipWeek:
      evidenceReconciled
        ? validation.championshipWeek
        : null,

    championTeamKey:
      evidenceReconciled
        ? validation.championTeamKey
        : null,

    runnerUpTeamKey:
      evidenceReconciled
        ? validation.runnerUpTeamKey
        : null,

    weeklyEvidence:
      extracted.map(week => ({
        week: week.week,
        evidenceComplete:
          week.evidenceComplete,
        observedMatchupCount:
          week.observedMatchupCount,
        extractedMatchupCount:
          week.extractedMatchupCount,
        issues: week.issues,
      })),

    sourceSchemaVerified: false,
    liveYahooEvidenceVerified: false,
    championshipPublicationAuthorized: false,
    liveRetrievalEnabled: false,
    historicalRetention: false,
    publicationEnabled: false,
    yahooRequests: 0,
    databaseWrites: 0,
  };
}