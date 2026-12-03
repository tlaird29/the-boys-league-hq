export const YAHOO_PLAYOFF_VALIDATION_POLICY =
  Object.freeze({
    version: "1.0.0",
    supportedChampionshipTeams: 8,
    expectedChampionshipRounds: 3,
    expectedChampionshipMatchups: 7,
    requireExplicitBracketEvidence: true,
    requireOfficialWinnerEvidence: true,
    excludeConsolationGames: true,
    historicalRetention: false,
    publicationEnabled: false,
  });

export type PlayoffMatchupEvidence = {
  week: number;

  firstTeamKey: string;
  secondTeamKey: string;

  firstScore: number;
  secondScore: number;

  scoringFinal: boolean;

  bracket:
    | "championship"
    | "consolation"
    | "unknown";

  officialWinnerTeamKey:
    | string
    | null;
};

export type PlayoffValidationInput = {
  playoffStartWeek: number;
  leagueEndWeek: number;

  numberOfPlayoffTeams: number;

  regularSeasonTeamKeys:
    readonly string[];

  matchups:
    readonly PlayoffMatchupEvidence[];
};

function sameTeams(
  first: readonly string[],
  second: readonly string[]
) {
  return (
    first.length === second.length &&
    new Set(first).size === first.length &&
    new Set(second).size === second.length &&
    first.every(key => second.includes(key))
  );
}

export function validateYahooPlayoffBracket(
  input: PlayoffValidationInput
) {
  const issues: string[] = [];

  const regularTeams = new Set(
    input.regularSeasonTeamKeys
  );

  const validConfiguration =
    Number.isInteger(input.playoffStartWeek) &&
    Number.isInteger(input.leagueEndWeek) &&
    input.playoffStartWeek >= 1 &&
    input.leagueEndWeek <= 18 &&
    input.leagueEndWeek -
      input.playoffStartWeek === 2 &&
    input.numberOfPlayoffTeams === 8 &&
    input.regularSeasonTeamKeys.length === 10 &&
    regularTeams.size === 10 &&
    [...regularTeams].every(
      key => key.trim() !== ""
    );

  if (!validConfiguration) {
    issues.push(
      "Unsupported or incomplete playoff configuration."
    );
  }

  const championshipGames =
    input.matchups.filter(
      matchup =>
        matchup.bracket === "championship"
    );

  const consolationGames =
    input.matchups.filter(
      matchup =>
        matchup.bracket === "consolation"
    );

  const unknownGames =
    input.matchups.filter(
      matchup =>
        matchup.bracket === "unknown"
    );

  if (unknownGames.length > 0) {
    issues.push(
      "One or more matchups have an unknown bracket."
    );
  }

  const appearances = new Set<string>();

  for (const matchup of input.matchups) {
    if (
      !Number.isInteger(matchup.week) ||
      matchup.week < input.playoffStartWeek ||
      matchup.week > input.leagueEndWeek
    ) {
      issues.push(
        "Unexpected postseason week."
      );
    }

    if (
      matchup.firstTeamKey ===
        matchup.secondTeamKey ||
      !regularTeams.has(
        matchup.firstTeamKey
      ) ||
      !regularTeams.has(
        matchup.secondTeamKey
      )
    ) {
      issues.push(
        "Invalid postseason team identity."
      );
    }

    for (const teamKey of [
      matchup.firstTeamKey,
      matchup.secondTeamKey,
    ]) {
      const appearance =
        `${matchup.week}:${teamKey}`;

      if (appearances.has(appearance)) {
        issues.push(
          "Duplicate team appearance within a postseason week."
        );
      }

      appearances.add(appearance);
    }

    if (
      matchup.bracket === "championship"
    ) {
      if (
        !matchup.scoringFinal ||
        !Number.isFinite(
          matchup.firstScore
        ) ||
        !Number.isFinite(
          matchup.secondScore
        )
      ) {
        issues.push(
          "Championship matchup scoring is incomplete."
        );
      }

      const winner =
        matchup.officialWinnerTeamKey;

      if (
        winner === null ||
        (
          winner !== matchup.firstTeamKey &&
          winner !== matchup.secondTeamKey
        )
      ) {
        issues.push(
          "Official championship winner evidence is missing or invalid."
        );
      }

      if (
        matchup.firstScore >
          matchup.secondScore &&
        winner !== matchup.firstTeamKey
      ) {
        issues.push(
          "Official winner conflicts with the reported score."
        );
      }

      if (
        matchup.secondScore >
          matchup.firstScore &&
        winner !== matchup.secondTeamKey
      ) {
        issues.push(
          "Official winner conflicts with the reported score."
        );
      }
    }
  }

  const rounds = [
    {
      name: "Quarterfinals",
      week: input.playoffStartWeek,
      expectedMatchups: 4,
    },
    {
      name: "Semifinals",
      week: input.playoffStartWeek + 1,
      expectedMatchups: 2,
    },
    {
      name: "Championship",
      week: input.playoffStartWeek + 2,
      expectedMatchups: 1,
    },
  ].map(round => {
    const games =
      championshipGames.filter(
        matchup =>
          matchup.week === round.week
      );

    if (
      games.length !== round.expectedMatchups
    ) {
      issues.push(
        `${round.name}: expected ` +
        `${round.expectedMatchups} championship matchups.`
      );
    }

    return {
      ...round,

      games,

      participantKeys:
        games.flatMap(matchup => [
          matchup.firstTeamKey,
          matchup.secondTeamKey,
        ]),

      winnerKeys:
        games
          .map(
            matchup =>
              matchup.officialWinnerTeamKey
          )
          .filter(
            (key): key is string =>
              key !== null
          ),
    };
  });

  if (
    rounds[0].participantKeys.length !== 8 ||
    new Set(
      rounds[0].participantKeys
    ).size !== 8
  ) {
    issues.push(
      "Eight distinct championship participants are required."
    );
  }

  if (
    !sameTeams(
      rounds[0].winnerKeys,
      rounds[1].participantKeys
    )
  ) {
    issues.push(
      "Quarterfinal winners do not reconcile with semifinal participants."
    );
  }

  if (
    !sameTeams(
      rounds[1].winnerKeys,
      rounds[2].participantKeys
    )
  ) {
    issues.push(
      "Semifinal winners do not reconcile with championship participants."
    );
  }

  const verified =
    validConfiguration &&
    issues.length === 0 &&
    championshipGames.length === 7;

  const final =
    verified
      ? rounds[2].games[0]
      : null;

  const championTeamKey =
    final?.officialWinnerTeamKey ??
    null;

  const runnerUpTeamKey =
    final && championTeamKey
      ? final.firstTeamKey ===
          championTeamKey
        ? final.secondTeamKey
        : final.firstTeamKey
      : null;

  return {
    status: verified
      ? "evidence-reconciled"
      : "unverified",

    validConfiguration,

    issues: [...new Set(issues)],

    rounds: rounds.map(round => ({
      name: round.name,
      week: round.week,
      expectedMatchups:
        round.expectedMatchups,
      observedMatchups:
        round.games.length,
    })),

    championshipMatchupCount:
      championshipGames.length,

    consolationMatchupCount:
      consolationGames.length,

    unknownMatchupCount:
      unknownGames.length,

    bracketEvidenceReconciled:
      verified,

    championTeamKey,
    runnerUpTeamKey,

    liveYahooEvidenceVerified: false,
    historicalRetention: false,
    publicationEnabled: false,

    yahooRequests: 0,
    databaseWrites: 0,
  };
}