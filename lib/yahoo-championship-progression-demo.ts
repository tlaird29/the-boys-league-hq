import {
  extractYahooPostseasonWeek,
} from "./yahoo-playoff-evidence-extraction";

import {
  reconcileChampionshipProgression,
} from "./yahoo-championship-progression";

export const PROGRESSION_DEMO_POLICY =
  Object.freeze({
    version: "1.0.0",
    dataSource: "fictional-fixture",
    fictionalDataOnly: true,
    commissionerOnly: true,
    liveRetrievalEnabled: false,
    historicalRetention: false,
    publicationEnabled: false,
  });

export type ProgressionDemoScenario =
  | "valid"
  | "missing-winner"
  | "invalid-advancement"
  | "unfinished-final";

const LEAGUE_KEY = "999.l.999";

const TEAM_KEYS = Array.from(
  { length: 10 },
  (_, index) =>
    `${LEAGUE_KEY}.t.${index + 1}`
);

export function fictionalTeamName(
  key: string | null
): string {
  if (!key) {
    return "Unverified";
  }

  const index = TEAM_KEYS.indexOf(key);

  return index >= 0
    ? `Fictional Team ${index + 1}`
    : "Unknown fictional team";
}

function team(
  number: number,
  score: number,
  week: number
) {
  return {
    team: [
      [
        {
          team_key:
            TEAM_KEYS[number - 1],
        },
        {
          name:
            `Fictional Team ${number}`,
        },
      ],
      {
        team_points: {
          coverage_type: "week",
          week: String(week),
          total: String(score),
        },
      },
      {
        team_projected_points: {
          total: "125.00",
        },
      },
    ],
  };
}

function matchup(
  week: number,
  first: number,
  second: number,
  scenario: ProgressionDemoScenario,
  final = false
) {
  const unfinished =
    final &&
    scenario === "unfinished-final";

  const missingWinner =
    final &&
    scenario === "missing-winner";

  const firstScore =
    150 + first;

  const secondScore =
    100 + second;

  return {
    matchup: {
      week: String(week),

      status: unfinished
        ? "midevent"
        : "postevent",

      is_completed:
        unfinished ? 0 : 1,

      is_playoffs: 1,
      is_consolation: 0,

      ...(
        missingWinner
          ? {}
          : {
              winner_team_key:
                TEAM_KEYS[first - 1],
            }
      ),

      "0": {
        teams: {
          "0": team(
            first,
            firstScore,
            week
          ),

          "1": team(
            second,
            secondScore,
            week
          ),

          count: 2,
        },
      },
    },
  };
}

function createWeek(
  week: number,
  pairs: readonly (
    readonly [number, number]
  )[],
  scenario: ProgressionDemoScenario
) {
  const games = pairs.map(
    ([first, second], index) =>
      matchup(
        week,
        first,
        second,
        scenario,
        week === 17 && index === 0
      )
  );

  return {
    leagueKey: LEAGUE_KEY,
    week,

    payload: {
      fantasy_content: {
        league: [
          {
            league_key: LEAGUE_KEY,
            name: "FICTIONAL DEMO LEAGUE",
          },
          {
            scoreboard: {
              week: String(week),

              "0": {
                matchups:
                  Object.fromEntries([
                    ...games.map(
                      (game, index) => [
                        String(index),
                        game,
                      ]
                    ),
                    [
                      "count",
                      games.length,
                    ],
                  ]),
              },
            },
          },
        ],
      },
    },
  };
}

export function runChampionshipProgressionDemo(
  scenario: ProgressionDemoScenario =
    "valid"
) {
  const invalidAdvancement =
    scenario === "invalid-advancement";

  const weeks = [
    createWeek(
      15,
      [
        [1, 8],
        [2, 7],
        [3, 6],
        [4, 5],
      ],
      scenario
    ),

    createWeek(
      16,
      invalidAdvancement
        ? [
            [1, 5],
            [2, 3],
            [4, 8],
            [6, 7],
          ]
        : [
            [1, 4],
            [2, 3],
            [5, 8],
            [6, 7],
          ],
      scenario
    ),

    createWeek(
      17,
      [
        [1, 2],
        [3, 4],
        [5, 6],
        [7, 8],
      ],
      scenario
    ),
  ];

  const extracted = weeks.map(
    extractYahooPostseasonWeek
  );

  const extractionIssues =
    extracted.flatMap(
      week =>
        week.issues.map(
          issue =>
            `Week ${week.week}: ${issue}`
        )
    );

  const extractionComplete =
    extracted.length === 3 &&
    extracted.every(
      week =>
        week.evidenceComplete &&
        week.leagueIdentityVerified &&
        week.weekVerified &&
        week.observedMatchupCount === 4 &&
        week.extractedMatchupCount === 4
    );

  const progression =
    reconcileChampionshipProgression({
      leagueKey: LEAGUE_KEY,

      leagueIdentityVerified:
        extracted.every(
          week =>
            week.leagueIdentityVerified
        ),

      playoffStartWeek: 15,
      leagueEndWeek: 17,
      numberOfPlayoffTeams: 8,

      regularSeasonTeamKeys:
        [...TEAM_KEYS],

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

  const issues = [
    ...new Set([
      ...extractionIssues,
      ...progression.issues,
      ...(
        extractionComplete
          ? []
          : [
              "Complete fictional extraction is required.",
            ]
      ),
    ]),
  ];

  const demonstrationPassed =
    extractionComplete &&
    progression.progressionReconciled &&
    issues.length === 0;

  return {
    scenario,

    dataSource:
      "fictional-fixture" as const,

    fictionalDataOnly: true,

    extractionComplete,
    demonstrationPassed,

    observedMatchupCount:
      extracted.reduce(
        (total, week) =>
          total +
          week.observedMatchupCount,
        0
      ),

    extractedMatchupCount:
      extracted.reduce(
        (total, week) =>
          total +
          week.extractedMatchupCount,
        0
      ),

    weeklyEvidence:
      extracted.map(week => ({
        week: week.week,

        evidenceComplete:
          week.evidenceComplete,

        observedMatchupCount:
          week.observedMatchupCount,

        extractedMatchupCount:
          week.extractedMatchupCount,

        playoffMarkedMatchupCount:
          week.championshipMatchupCount,

        explicitConsolationMatchupCount:
          week.consolationMatchupCount,
      })),

    rounds:
      demonstrationPassed
        ? progression.rounds
        : [],

    classifiedMatchups:
      demonstrationPassed
        ? progression.classifiedMatchups
        : [],

    championshipMatchupCount:
      demonstrationPassed
        ? progression.championshipMatchupCount
        : 0,

    placementMatchupCount:
      demonstrationPassed
        ? progression.placementMatchupCount
        : 0,

    explicitConsolationMatchupCount:
      demonstrationPassed
        ? progression.explicitConsolationMatchupCount
        : 0,

    fictionalChampion:
      demonstrationPassed
        ? fictionalTeamName(
            progression.championTeamKey
          )
        : null,

    fictionalRunnerUp:
      demonstrationPassed
        ? fictionalTeamName(
            progression.runnerUpTeamKey
          )
        : null,

    issues,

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