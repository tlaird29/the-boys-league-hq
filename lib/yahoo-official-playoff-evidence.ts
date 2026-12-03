import {
  validateYahooPlayoffBracket,
  type PlayoffMatchupEvidence,
} from "./yahoo-playoff-validation";

export const OFFICIAL_PLAYOFF_EVIDENCE_POLICY =
  Object.freeze({
    version: "1.0.0",
    expectedLeagueTeams: 10,
    expectedPlayoffTeams: 8,
    expectedRounds: 3,
    requireOfficialWinner: true,
    requireExplicitBracket: true,
    requireCompletedScoring: true,
    requireVerifiedLeagueIdentity: true,
    allowScoreInferredWinner: false,
    allowInferredBracket: false,
    liveRetrievalEnabled: false,
    historicalRetention: false,
    publicationEnabled: false,
  });

export type OfficialPostseasonMatchup = {
  week: number;
  leagueKey: string;
  teamKeys: readonly string[];
  scores: readonly number[];
  completed: boolean;
  bracket:
    | "championship"
    | "consolation"
    | "unknown";
  officialWinnerTeamKey: string | null;
};

export type OfficialPlayoffEvidenceInput = {
  leagueKey: string;
  leagueIdentityVerified: boolean;
  playoffStartWeek: number;
  leagueEndWeek: number;
  numberOfPlayoffTeams: number;
  regularSeasonTeamKeys: readonly string[];
  completedWeeks: readonly number[];
  matchups: readonly OfficialPostseasonMatchup[];
};

export function evaluateOfficialPlayoffEvidence(
  input: OfficialPlayoffEvidenceInput
) {
  const issues: string[] = [];

  const expectedWeeks = [
    input.playoffStartWeek,
    input.playoffStartWeek + 1,
    input.playoffStartWeek + 2,
  ];

  const completedWeeks = new Set(
    input.completedWeeks
  );

  if (
    !input.leagueIdentityVerified ||
    !input.leagueKey.trim()
  ) {
    issues.push(
      "League identity has not been verified."
    );
  }

  if (
    completedWeeks.size !==
    input.completedWeeks.length
  ) {
    issues.push(
      "Duplicate completed week evidence."
    );
  }

  if (
    !expectedWeeks.every(
      week => completedWeeks.has(week)
    )
  ) {
    issues.push(
      "Completed postseason week evidence is missing."
    );
  }

  const prefix = `${input.leagueKey}.t.`;

  if (
    input.regularSeasonTeamKeys.some(
      key =>
        !key.startsWith(prefix) ||
        !/^\d+$/.test(
          key.slice(prefix.length)
        )
    )
  ) {
    issues.push(
      "Regular-season team identity mismatch."
    );
  }

  const evidence: PlayoffMatchupEvidence[] = [];

  for (const matchup of input.matchups) {
    if (
      matchup.leagueKey !== input.leagueKey
    ) {
      issues.push(
        "Postseason league identity mismatch."
      );

      continue;
    }

    if (
      matchup.teamKeys.length !== 2 ||
      matchup.scores.length !== 2 ||
      matchup.teamKeys[0] ===
        matchup.teamKeys[1] ||
      matchup.teamKeys.some(
        key => !key.startsWith(prefix)
      ) ||
      matchup.scores.some(
        score => !Number.isFinite(score)
      )
    ) {
      issues.push(
        "Malformed postseason matchup."
      );

      continue;
    }

    if (
      !expectedWeeks.includes(matchup.week)
    ) {
      issues.push(
        "Unexpected postseason week."
      );
    }

    if (
      !matchup.completed ||
      !completedWeeks.has(matchup.week)
    ) {
      issues.push(
        "Postseason scoring is not final."
      );
    }

    if (
      matchup.bracket !== "championship" &&
      matchup.bracket !== "consolation"
    ) {
      issues.push(
        "Explicit bracket evidence is missing."
      );
    }

    if (
      matchup.bracket === "championship" &&
      (
        !matchup.officialWinnerTeamKey ||
        !matchup.teamKeys.includes(
          matchup.officialWinnerTeamKey
        )
      )
    ) {
      issues.push(
        "Official championship winner is missing."
      );
    }

    if (
      matchup.officialWinnerTeamKey !== null &&
      !matchup.teamKeys.includes(
        matchup.officialWinnerTeamKey
      )
    ) {
      issues.push(
        "Official winner identity is invalid."
      );
    }

    evidence.push({
      week: matchup.week,
      firstTeamKey: matchup.teamKeys[0],
      secondTeamKey: matchup.teamKeys[1],
      firstScore: matchup.scores[0],
      secondScore: matchup.scores[1],
      scoringFinal: matchup.completed,
      bracket: matchup.bracket,
      officialWinnerTeamKey:
        matchup.officialWinnerTeamKey,
    });
  }

  const validation =
    validateYahooPlayoffBracket({
      playoffStartWeek:
        input.playoffStartWeek,

      leagueEndWeek:
        input.leagueEndWeek,

      numberOfPlayoffTeams:
        input.numberOfPlayoffTeams,

      regularSeasonTeamKeys:
        input.regularSeasonTeamKeys,

      matchups: evidence,
    });

  const allIssues = [
    ...new Set([
      ...issues,
      ...validation.issues,
    ]),
  ];

  const evidenceReconciled =
    allIssues.length === 0 &&
    validation.bracketEvidenceReconciled;

  return {
    status: evidenceReconciled
      ? "evidence-reconciled"
      : "unverified",

    evidenceReconciled,

    issues: allIssues,

    rounds: validation.rounds,

    championshipMatchupCount:
      validation.championshipMatchupCount,

    consolationMatchupCount:
      validation.consolationMatchupCount,

    championshipWeek:
      evidenceReconciled
        ? input.leagueEndWeek
        : null,

    championTeamKey:
      evidenceReconciled
        ? validation.championTeamKey
        : null,

    runnerUpTeamKey:
      evidenceReconciled
        ? validation.runnerUpTeamKey
        : null,

    completedPostseasonWeeks:
      expectedWeeks.filter(
        week => completedWeeks.has(week)
      ),

    liveYahooEvidenceVerified: false,
    liveRetrievalEnabled: false,
    historicalRetention: false,
    publicationEnabled: false,
    yahooRequests: 0,
    databaseWrites: 0,
  };
}