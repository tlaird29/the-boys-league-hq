import {
  calculateLiveStatistics,
  type LiveWeekResult,
} from "./yahoo-live-statistics";

import {
  createSeasonCoveragePlan,
  validateSeasonCoverage,
  type SeasonCoverageInput,
  type WeekCoverageEvidence,
} from "./yahoo-season-coverage";

export const FULL_SEASON_STATISTICS_POLICY =
  Object.freeze({
    version: "1.0.0",
    separateSeasonPhases: true,
    requireCompleteRegularSeason: true,
    requireConsistentTeamIdentities: true,
    sharedWeeklyAwards: true,
    officialPlayoffResultsEnabled: false,
    fullSeasonLiveRetrievalEnabled: false,
    historicalRetention: false,
    publicationEnabled: false,
    automaticRetrieval: false,
  });

export function calculateFullSeasonStatistics(
  input: SeasonCoverageInput,
  weeks: readonly LiveWeekResult[]
) {
  const plan = createSeasonCoveragePlan(input);

  const evidence: WeekCoverageEvidence[] =
    weeks.map(result => {
      const teams = result.games.flatMap(
        game => [game.a, game.b]
      );

      const scoresValid = teams.every(
        team =>
          Number.isFinite(team.points) &&
          Boolean(team.name.trim()) &&
          Boolean(team.key.trim())
      );

      const correctWeeks = result.games.every(
        game => game.week === result.week
      );

      return {
        week: result.week,

        scoringFinal:
          result.scoringFinal &&
          scoresValid &&
          correctWeeks,

        teamKeys: teams.map(team => team.key),

        matchupCount: result.games.length,

        phase:
          result.week <= input.regularSeasonEndWeek
            ? "regular-season"
            : "playoffs",
      };
    });

  const coverage = validateSeasonCoverage(
    input,
    evidence
  );

  const regularWeeks = weeks.filter(
    result =>
      coverage.verifiedRegularSeasonWeeks
        .includes(result.week)
  );

  const regularSeason =
    calculateLiveStatistics(regularWeeks);

  const playoffObservations = weeks
    .filter(
      result =>
        coverage.observedPlayoffWeeks
          .includes(result.week)
    )
    .sort((a, b) => a.week - b.week)
    .map(result => ({
      week: result.week,

      matchupCount: result.games.length,

      teamCount: result.games.length * 2,

      matchups: result.games.map(game => ({
        firstTeam: game.a.name,
        secondTeam: game.b.name,
        firstScore: game.a.points,
        secondScore: game.b.points,

        higherScoringTeam:
          game.a.points > game.b.points
            ? game.a.name
            : game.b.points > game.a.points
              ? game.b.name
              : null,

        margin: Math.round(
          Math.abs(
            game.a.points - game.b.points
          ) * 100
        ) / 100,
      })),

      officialResultsVerified: false,
      championshipBracketVerified: false,
    }));

  const teams = regularSeason.standings;

  function leaders(
    field:
      | "pointsFor"
      | "pointsAgainst"
      | "pointsPerGame"
      | "pointDifferential"
      | "highestScore"
      | "lowestScore"
      | "longestWinningStreak"
      | "longestLosingStreak"
      | "goatAwards"
      | "bumAwards",

    direction: "highest" | "lowest"
  ) {
    if (teams.length === 0) {
      return [];
    }

    const values = teams.map(
      team => team[field]
    );

    const target =
      direction === "highest"
        ? Math.max(...values)
        : Math.min(...values);

    return teams
      .filter(team => team[field] === target)
      .map(team => ({
        teamKey: team.key,
        teamName: team.name,
        value: target,
      }));
  }

  const regularSeasonSuperlatives = {
    mostPoints: leaders(
      "pointsFor",
      "highest"
    ),

    fewestPoints: leaders(
      "pointsFor",
      "lowest"
    ),

    highestScoringAverage: leaders(
      "pointsPerGame",
      "highest"
    ),

    highestSingleWeekScore: leaders(
      "highestScore",
      "highest"
    ),

    lowestSingleWeekScore: leaders(
      "lowestScore",
      "lowest"
    ),

    bestPointDifferential: leaders(
      "pointDifferential",
      "highest"
    ),

    worstPointDifferential: leaders(
      "pointDifferential",
      "lowest"
    ),

    longestWinningStreak: leaders(
      "longestWinningStreak",
      "highest"
    ),

    longestLosingStreak: leaders(
      "longestLosingStreak",
      "highest"
    ),

    toughestScheduleByPointsAgainst: leaders(
      "pointsAgainst",
      "highest"
    ),

    easiestScheduleByPointsAgainst: leaders(
      "pointsAgainst",
      "lowest"
    ),

    mostGoatTrophies: leaders(
      "goatAwards",
      "highest"
    ),

    mostBumTrophies: leaders(
      "bumAwards",
      "highest"
    ),
  };

  const totalPointsFor = Math.round(
    teams.reduce(
      (sum, team) => sum + team.pointsFor,
      0
    ) * 100
  ) / 100;

  const totalPointsAgainst = Math.round(
    teams.reduce(
      (sum, team) => sum + team.pointsAgainst,
      0
    ) * 100
  ) / 100;

  const totalWins = teams.reduce(
    (sum, team) => sum + team.wins,
    0
  );

  const totalLosses = teams.reduce(
    (sum, team) => sum + team.losses,
    0
  );

  const totalTies = teams.reduce(
    (sum, team) => sum + team.ties,
    0
  );

  const totalTeamGames = teams.reduce(
    (sum, team) => sum + team.games,
    0
  );

  const totalsReconciled =
    teams.length > 0 &&
    totalPointsFor === totalPointsAgainst &&
    totalWins === totalLosses &&
    totalTies % 2 === 0 &&
    totalTeamGames ===
      regularSeason.totalMatchups * 2 &&
    totalTeamGames ===
      totalWins + totalLosses + totalTies &&
    teams.every(
      team =>
        team.games ===
          coverage.verifiedRegularSeasonWeeks.length
    );

  const regularSeasonVerified =
    coverage.regularSeasonComplete &&
    totalsReconciled &&
    teams.length === 10;

  const completedWeeksVerified =
    coverage.completedRegularSeasonCoverageVerified &&
    totalsReconciled &&
    teams.length === 10;

  return {
    season: input.season,

    policyVersion:
      FULL_SEASON_STATISTICS_POLICY.version,

    status:
      teams.length === 0
        ? "unavailable"
        : regularSeasonVerified
          ? "regular-season-verified"
          : completedWeeksVerified
            ? "season-to-date-verified"
            : "partial",

    plan,
    coverage,

    regularSeason: {
      ...regularSeason,

      superlatives:
        regularSeasonSuperlatives,

      totals: {
        totalPointsFor,
        totalPointsAgainst,
        totalWins,
        totalLosses,
        totalTies,
        totalTeamGames,
        totalsReconciled,
      },

      complete: regularSeasonVerified,

      awardsFinal:
        regularSeasonVerified,
    },

    playoffs: {
      observations: playoffObservations,

      observedWeeks:
        coverage.observedPlayoffWeeks,

      totalObservedMatchups:
        playoffObservations.reduce(
          (sum, week) =>
            sum + week.matchupCount,
          0
        ),

      officialResultsVerified: false,
      consolationGamesSeparated: false,
      championshipVerified: false,
    },

    regularSeasonVerified,
    completedWeeksVerified,

    fullSeasonVerified: false,
    officialStandingsVerified: false,
    managerIdentitiesVerified: false,

    restrictions: {
      historicalRetention: false,
      calculatedStatisticsRetention: false,
      publicationEnabled: false,
      automaticRetrieval: false,
      aiProcessing: false,
    },

    yahooRequests: 0,
    databaseWrites: 0,
  };
}