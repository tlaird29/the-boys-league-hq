import type {
  OfficialPlayoffEvidenceInput,
  OfficialPostseasonMatchup,
} from "./yahoo-official-playoff-evidence";

export const CHAMPIONSHIP_PROGRESSION_POLICY =
  Object.freeze({
    version: "1.0.0",
    expectedLeagueTeams: 10,
    expectedPlayoffTeams: 8,
    expectedRounds: 3,
    expectedAdvancementCounts: [4, 2, 1],
    requireOfficialWinners: true,
    requireCompletedScoring: true,
    requireVerifiedLeagueIdentity: true,
    requireConsistentAdvancement: true,
    allowScoreInferredWinner: false,
    liveRetrievalEnabled: false,
    historicalRetention: false,
    publicationEnabled: false,
  });

type ClassifiedMatchup =
  OfficialPostseasonMatchup & {
    progressionRole:
      | "championship-advancement"
      | "placement"
      | "explicit-consolation";
  };

type ProgressionRound = {
  week: number;
  round:
    | "quarterfinal"
    | "semifinal"
    | "championship";
  eligibleTeamKeys: string[];
  advancingTeamKeys: string[];
  championshipMatchupCount: number;
  placementMatchupCount: number;
  consolationMatchupCount: number;
};

export function reconcileChampionshipProgression(
  input: OfficialPlayoffEvidenceInput
) {
  const issues: string[] = [];

  const classifiedMatchups:
    ClassifiedMatchup[] = [];

  const rounds: ProgressionRound[] = [];

  const expectedWeeks = [
    input.playoffStartWeek,
    input.playoffStartWeek + 1,
    input.playoffStartWeek + 2,
  ];

  const roundNames = [
    "quarterfinal",
    "semifinal",
    "championship",
  ] as const;

  const expectedCounts = [4, 2, 1];

  const leagueTeams = new Set(
    input.regularSeasonTeamKeys
  );

  const completedWeeks = new Set(
    input.completedWeeks
  );

  const prefix = `${input.leagueKey}.t.`;

  function validTeamKey(key: string) {
    return (
      key.startsWith(prefix) &&
      /^\d+$/.test(
        key.slice(prefix.length)
      ) &&
      leagueTeams.has(key)
    );
  }

  if (
    !input.leagueIdentityVerified ||
    !/^\d+\.l\.\d+$/.test(input.leagueKey)
  ) {
    issues.push(
      "Verified league identity is required."
    );
  }

  if (
    input.regularSeasonTeamKeys.length !== 10 ||
    leagueTeams.size !== 10
  ) {
    issues.push(
      "Exactly ten distinct league teams are required."
    );
  }

  if (
    input.regularSeasonTeamKeys.some(
      key => !validTeamKey(key)
    )
  ) {
    issues.push(
      "Invalid regular-season team identity."
    );
  }

  if (input.numberOfPlayoffTeams !== 8) {
    issues.push(
      "An eight-team playoff format is required."
    );
  }

  if (
    !Number.isInteger(input.playoffStartWeek) ||
    input.playoffStartWeek < 1 ||
    input.leagueEndWeek > 18 ||
    input.leagueEndWeek !==
      input.playoffStartWeek + 2
  ) {
    issues.push(
      "Invalid three-round postseason boundaries."
    );
  }

  if (
    input.completedWeeks.length !== 3 ||
    completedWeeks.size !== 3 ||
    !expectedWeeks.every(
      week => completedWeeks.has(week)
    )
  ) {
    issues.push(
      "Three distinct completed postseason weeks are required."
    );
  }

  const weeklyTeams =
    new Map<number, Set<string>>();

  for (const game of input.matchups) {
    const label = `Week ${game.week}`;

    if (game.leagueKey !== input.leagueKey) {
      issues.push(
        `${label}: league identity mismatch.`
      );
    }

    if (!expectedWeeks.includes(game.week)) {
      issues.push(
        `${label}: unexpected postseason week.`
      );
    }

    if (
      !game.completed ||
      !completedWeeks.has(game.week)
    ) {
      issues.push(
        `${label}: scoring is not final.`
      );
    }

    if (
      game.bracket !== "championship" &&
      game.bracket !== "consolation"
    ) {
      issues.push(
        `${label}: explicit playoff classification is missing.`
      );
    }

    if (
      game.teamKeys.length !== 2 ||
      game.teamKeys[0] === game.teamKeys[1] ||
      game.teamKeys.some(
        key => !validTeamKey(key)
      )
    ) {
      issues.push(
        `${label}: invalid matchup participants.`
      );

      continue;
    }

    if (
      game.scores.length !== 2 ||
      game.scores.some(
        score => !Number.isFinite(score)
      )
    ) {
      issues.push(
        `${label}: invalid actual scores.`
      );

      continue;
    }

    const winner =
      game.officialWinnerTeamKey;

    if (
      !winner ||
      !game.teamKeys.includes(winner)
    ) {
      issues.push(
        `${label}: official winner is missing or invalid.`
      );
    } else {
      const winnerIndex =
        game.teamKeys.indexOf(winner);

      const loserIndex =
        winnerIndex === 0 ? 1 : 0;

      if (
        game.scores[winnerIndex] <
        game.scores[loserIndex]
      ) {
        issues.push(
          `${label}: official winner conflicts with actual scores.`
        );
      }
    }

    const seen =
      weeklyTeams.get(game.week) ??
      new Set<string>();

    for (const key of game.teamKeys) {
      if (seen.has(key)) {
        issues.push(
          `${label}: duplicate weekly team appearance.`
        );
      }

      seen.add(key);
    }

    weeklyTeams.set(game.week, seen);
  }

  function result(
    championTeamKey: string | null = null,
    runnerUpTeamKey: string | null = null
  ) {
    const uniqueIssues = [
      ...new Set(issues),
    ];

    const progressionReconciled =
      uniqueIssues.length === 0 &&
      rounds.length === 3 &&
      championTeamKey !== null &&
      runnerUpTeamKey !== null;

    return {
      status: progressionReconciled
        ? "progression-reconciled"
        : "unverified",

      progressionReconciled,

      issues: uniqueIssues,

      rounds: progressionReconciled
        ? rounds
        : [],

      classifiedMatchups:
        progressionReconciled
          ? classifiedMatchups
          : [],

      championshipMatchupCount:
        progressionReconciled
          ? classifiedMatchups.filter(
              game =>
                game.progressionRole ===
                "championship-advancement"
            ).length
          : 0,

      placementMatchupCount:
        progressionReconciled
          ? classifiedMatchups.filter(
              game =>
                game.progressionRole ===
                "placement"
            ).length
          : 0,

      explicitConsolationMatchupCount:
        progressionReconciled
          ? classifiedMatchups.filter(
              game =>
                game.progressionRole ===
                "explicit-consolation"
            ).length
          : 0,

      championshipWeek:
        progressionReconciled
          ? input.leagueEndWeek
          : null,

      championTeamKey:
        progressionReconciled
          ? championTeamKey
          : null,

      runnerUpTeamKey:
        progressionReconciled
          ? runnerUpTeamKey
          : null,

      sourceSchemaVerified: false,
      liveYahooEvidenceVerified: false,
      officialChampionshipVerified: false,
      championshipPublicationAuthorized: false,

      liveRetrievalEnabled: false,
      historicalRetention: false,
      publicationEnabled: false,

      yahooRequests: 0,
      databaseWrites: 0,
    };
  }

  if (issues.length > 0) {
    return result();
  }

  const openingGames =
    input.matchups.filter(
      game =>
        game.week === expectedWeeks[0] &&
        game.bracket === "championship"
    );

  if (openingGames.length !== 4) {
    issues.push(
      "Exactly four opening championship matchups are required."
    );

    return result();
  }

  const playoffTeamKeys = new Set(
    openingGames.flatMap(
      game => [...game.teamKeys]
    )
  );

  if (playoffTeamKeys.size !== 8) {
    issues.push(
      "Eight distinct opening playoff teams are required."
    );

    return result();
  }

  let eligibleTeams =
    new Set(playoffTeamKeys);

  let championTeamKey:
    string | null = null;

  let runnerUpTeamKey:
    string | null = null;

  for (
    let roundIndex = 0;
    roundIndex < expectedWeeks.length;
    roundIndex++
  ) {
    const week = expectedWeeks[roundIndex];

    const games =
      input.matchups.filter(
        game => game.week === week
      );

    const advancingTeams =
      new Set<string>();

    const matchedEligibleTeams =
      new Set<string>();

    let championshipCount = 0;
    let placementCount = 0;
    let consolationCount = 0;

    for (const game of games) {
      const eligibleCount =
        game.teamKeys.filter(
          key => eligibleTeams.has(key)
        ).length;

      if (eligibleCount === 1) {
        issues.push(
          `Week ${week}: an advancing team was paired with an eliminated or ineligible team.`
        );

        continue;
      }

      if (eligibleCount === 2) {
        if (game.bracket !== "championship") {
          issues.push(
            `Week ${week}: eligible championship teams have conflicting bracket indicators.`
          );

          continue;
        }

        const winner =
          game.officialWinnerTeamKey;

        if (!winner) {
          issues.push(
            `Week ${week}: official advancement winner is missing.`
          );

          continue;
        }

        championshipCount++;

        for (const key of game.teamKeys) {
          matchedEligibleTeams.add(key);
        }

        advancingTeams.add(winner);

        classifiedMatchups.push({
          ...game,
          progressionRole:
            "championship-advancement",
        });

        if (roundIndex === 2) {
          championTeamKey = winner;

          runnerUpTeamKey =
            game.teamKeys.find(
              key => key !== winner
            ) ?? null;
        }

        continue;
      }

      if (game.bracket === "consolation") {
        consolationCount++;

        classifiedMatchups.push({
          ...game,
          progressionRole:
            "explicit-consolation",
        });

        continue;
      }

      if (
        !game.teamKeys.every(
          key => playoffTeamKeys.has(key)
        )
      ) {
        issues.push(
          `Week ${week}: playoff-marked placement game contains a non-playoff team.`
        );

        continue;
      }

      placementCount++;

      classifiedMatchups.push({
        ...game,
        progressionRole: "placement",
      });
    }

    const expectedCount =
      expectedCounts[roundIndex];

    if (
      championshipCount !== expectedCount
    ) {
      issues.push(
        `Week ${week}: expected ${expectedCount} championship advancement matchups; found ${championshipCount}.`
      );
    }

    if (
      matchedEligibleTeams.size !==
      eligibleTeams.size
    ) {
      issues.push(
        `Week ${week}: championship participant coverage is incomplete.`
      );
    }

    if (
      advancingTeams.size !== expectedCount
    ) {
      issues.push(
        `Week ${week}: advancing winner count is inconsistent.`
      );
    }

    rounds.push({
      week,

      round: roundNames[roundIndex],

      eligibleTeamKeys:
        [...eligibleTeams].sort(),

      advancingTeamKeys:
        [...advancingTeams].sort(),

      championshipMatchupCount:
        championshipCount,

      placementMatchupCount:
        placementCount,

      consolationMatchupCount:
        consolationCount,
    });

    if (issues.length > 0) {
      return result();
    }

    eligibleTeams = advancingTeams;
  }

  if (
    !championTeamKey ||
    !runnerUpTeamKey ||
    championTeamKey === runnerUpTeamKey
  ) {
    issues.push(
      "A unique champion and runner-up could not be reconciled."
    );
  }

  if (
    classifiedMatchups.length !==
    input.matchups.length
  ) {
    issues.push(
      "Not all postseason matchups were classified."
    );
  }

  return result(
    championTeamKey,
    runnerUpTeamKey
  );
}