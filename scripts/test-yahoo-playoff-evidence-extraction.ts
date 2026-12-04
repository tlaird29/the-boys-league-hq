import assert from "node:assert/strict";

import {
  extractYahooPostseasonWeek,
  reconcileYahooPostseasonPayloads,
  YAHOO_PLAYOFF_EXTRACTION_POLICY,
} from "../lib/yahoo-playoff-evidence-extraction";

const leagueKey = "999.l.999";

const teams = Array.from(
  { length: 10 },
  (_, index) =>
    `${leagueKey}.t.${index + 1}`
);

type FixtureTeam = {
  team: [
    Array<Record<string, string>>,
    {
      team_points?: {
        coverage_type: string;
        total: string;
        week?: string;
      };
    },
    {
      team_projected_points: {
        total: string;
      };
    },
  ];
};

type FixtureTeams = {
  "0": FixtureTeam;
  "1": FixtureTeam;
  count: number;
};

type FixtureMatchup = {
  week: string;
  status?: string;
  is_completed?: number;
  is_playoffs?: number;
  is_consolation?: number;
  winner_team_key?: string;
  teams?: FixtureTeams;
  "0"?: {
    teams: FixtureTeams;
  };
};

function team(
  number: number,
  score: number
): FixtureTeam {
  return {
    team: [
      [
        {
          team_key: teams[number - 1],
        },
        {
          name: `Fictional Team ${number}`,
        },
      ],
      {
        team_points: {
          coverage_type: "week",
          total: String(score),
        },
      },
      {
        team_projected_points: {
          total: "999.99",
        },
      },
    ],
  };
}

function matchup(
  week: number,
  first: number,
  second: number,
  consolation = false
): FixtureMatchup {
  return {
    week: String(week),
    status: "postevent",
    is_completed: 1,
    is_playoffs: 1,
    is_consolation: consolation ? 1 : 0,

    winner_team_key:
      teams[first - 1],

    teams: {
      "0": team(first, 150),
      "1": team(second, 100),
      count: 2,
    },
  };
}

function getTeams(
  game: FixtureMatchup
): FixtureTeams {
  const result =
    game.teams ?? game["0"]?.teams;

  if (!result) {
    throw new Error(
      "Missing fictional teams."
    );
  }

  return result;
}

function nestTeams(
  game: FixtureMatchup
) {
  const original = getTeams(game);

  game["0"] = {
    teams: original,
  };

  delete game.teams;
}

function payload(
  week: number,
  matchups: FixtureMatchup[],
  key = leagueKey
) {
  return {
    fantasy_content: {
      league: [
        {
          league_key: key,
        },
        {
          scoreboard: {
            week: String(week),
            "0": {
              matchups: Object.fromEntries([
                ...matchups.map(
                  (game, index) => [
                    String(index),
                    { matchup: game },
                  ]
                ),
                [
                  "count",
                  matchups.length,
                ],
              ]),
            },
          },
        },
      ],
    },
  };
}

function createFixture() {
  const quarterfinals = [
    matchup(15, 1, 8),
    matchup(15, 2, 7),
    matchup(15, 3, 6),
    matchup(15, 4, 5),
    matchup(15, 9, 10, true),
  ];

  const semifinals = [
    matchup(16, 1, 4),
    matchup(16, 2, 3),
    matchup(16, 5, 8, true),
    matchup(16, 6, 7, true),
    matchup(16, 9, 10, true),
  ];

  const finals = [
    matchup(17, 1, 2),
    matchup(17, 3, 4, true),
    matchup(17, 5, 6, true),
    matchup(17, 7, 8, true),
    matchup(17, 9, 10, true),
  ];

  return {
    leagueKey,
    leagueIdentityVerified: true,
    playoffStartWeek: 15,
    leagueEndWeek: 17,
    numberOfPlayoffTeams: 8,
    regularSeasonTeamKeys: teams,

    weeks: [
      {
        leagueKey,
        week: 15,
        payload: payload(
          15,
          quarterfinals
        ),
      },
      {
        leagueKey,
        week: 16,
        payload: payload(
          16,
          semifinals
        ),
      },
      {
        leagueKey,
        week: 17,
        payload: payload(
          17,
          finals
        ),
      },
    ],
  };
}

function firstMatchup(
  fixture: ReturnType<typeof createFixture>,
  weekIndex = 0
): FixtureMatchup {
  const entry =
    fixture.weeks[weekIndex]
      .payload.fantasy_content.league[1];

  if (
    !entry ||
    !("scoreboard" in entry) ||
    !entry.scoreboard
  ) {
    throw new Error(
      "Invalid fictional fixture."
    );
  }

  const first =
    entry.scoreboard["0"].matchups["0"];

  if (
    !first ||
    typeof first !== "object" ||
    !("matchup" in first)
  ) {
    throw new Error(
      "Missing fictional matchup."
    );
  }

  return first.matchup as FixtureMatchup;
}

function expectInvalid(
  fixture: ReturnType<typeof createFixture>
) {
  const result =
    reconcileYahooPostseasonPayloads(
      fixture
    );

  assert.equal(
    result.evidenceReconciled,
    false
  );

  assert.equal(
    result.championTeamKey,
    null
  );

  assert.equal(
    result.runnerUpTeamKey,
    null
  );

  assert.equal(
    result.championshipWeek,
    null
  );

  assert.ok(result.issues.length > 0);
}

function extractSingle(
  game: FixtureMatchup
) {
  return extractYahooPostseasonWeek({
    leagueKey,
    week: Number(game.week),
    payload: payload(
      Number(game.week),
      [game]
    ),
  });
}

// Original complete postseason fixture.

const validFixture = createFixture();

const valid =
  reconcileYahooPostseasonPayloads(
    validFixture
  );

assert.equal(
  valid.evidenceReconciled,
  true
);

assert.equal(
  valid.championshipMatchupCount,
  7
);

assert.equal(
  valid.consolationMatchupCount,
  8
);

assert.equal(
  valid.championTeamKey,
  teams[0]
);

assert.equal(
  valid.runnerUpTeamKey,
  teams[1]
);

assert.equal(
  valid.championshipWeek,
  17
);

assert.equal(
  valid.liveYahooEvidenceVerified,
  false
);

assert.equal(
  valid.championshipPublicationAuthorized,
  false
);

const extracted =
  extractYahooPostseasonWeek(
    validFixture.weeks[0]
  );

assert.equal(
  extracted.evidenceComplete,
  true
);

assert.deepEqual(
  extracted.matchups[0].scores,
  [150, 100]
);

assert.equal(
  extracted.championshipMatchupCount,
  4
);

assert.equal(
  extracted.consolationMatchupCount,
  1
);

// Nested Yahoo numbered-object structure.

{
  const game = matchup(17, 1, 2);

  nestTeams(game);

  const result = extractSingle(game);

  assert.equal(
    result.evidenceComplete,
    true
  );

  assert.equal(
    result.extractedMatchupCount,
    1
  );

  assert.deepEqual(
    result.matchups[0].scores,
    [150, 100]
  );
}

// Explicit postevent status without
// an is_completed field.

{
  const game = matchup(17, 1, 2);

  delete game.is_completed;

  nestTeams(game);

  const result = extractSingle(game);

  assert.equal(
    result.evidenceComplete,
    true
  );

  assert.equal(
    result.matchups[0].completed,
    true
  );
}

// Explicit completion flag without status.

{
  const game = matchup(17, 1, 2);

  delete game.status;

  const result = extractSingle(game);

  assert.equal(
    result.evidenceComplete,
    true
  );

  assert.equal(
    result.matchups[0].completed,
    true
  );
}

// Neither completion indicator exists.

{
  const game = matchup(17, 1, 2);

  delete game.status;
  delete game.is_completed;

  const result = extractSingle(game);

  assert.equal(
    result.evidenceComplete,
    false
  );

  assert.equal(
    result.matchups[0].completed,
    false
  );

  assert.ok(
    result.issues.some(
      issue => issue.includes("missing")
    )
  );
}

// Contradictory completion indicators.

{
  const game = matchup(17, 1, 2);

  game.status = "midevent";

  const result = extractSingle(game);

  assert.equal(
    result.evidenceComplete,
    false
  );

  assert.equal(
    result.matchups[0].completed,
    false
  );
}

{
  const game = matchup(17, 1, 2);

  game.is_completed = 0;

  const result = extractSingle(game);

  assert.equal(
    result.evidenceComplete,
    false
  );
}

// Present but invalid completion field.

{
  const game = matchup(17, 1, 2);

  game.status = "";

  const result = extractSingle(game);

  assert.equal(
    result.evidenceComplete,
    false
  );
}

// Four-matchup championship week.
// This verifies extraction only, not
// full league or championship coverage.

{
  const games = [
    matchup(17, 1, 2),
    matchup(17, 3, 4, true),
    matchup(17, 5, 6, true),
    matchup(17, 7, 8, true),
  ];

  for (const game of games) {
    nestTeams(game);
    delete game.is_completed;
  }

  const result =
    extractYahooPostseasonWeek({
      leagueKey,
      week: 17,
      payload: payload(17, games),
    });

  assert.equal(
    result.evidenceComplete,
    true
  );

  assert.equal(
    result.observedMatchupCount,
    4
  );

  assert.equal(
    result.extractedMatchupCount,
    4
  );

  assert.equal(
    result.championshipMatchupCount,
    1
  );

  assert.equal(
    result.consolationMatchupCount,
    3
  );

  assert.equal(
    result.liveYahooEvidenceVerified,
    false
  );
}

// Missing explicit bracket classification.

{
  const fixture = createFixture();

  delete firstMatchup(fixture)
    .is_consolation;

  expectInvalid(fixture);
}

// Missing official winner.

{
  const fixture = createFixture();

  delete firstMatchup(fixture)
    .winner_team_key;

  expectInvalid(fixture);
}

// Official winner conflicts with scores.

{
  const fixture = createFixture();

  firstMatchup(fixture)
    .winner_team_key = teams[7];

  expectInvalid(fixture);
}

// Official winner is not a participant.

{
  const fixture = createFixture();

  firstMatchup(fixture)
    .winner_team_key = teams[9];

  expectInvalid(fixture);
}

// Unfinished matchup.

{
  const fixture = createFixture();

  firstMatchup(fixture)
    .status = "midevent";

  expectInvalid(fixture);
}

// Conflicting completion evidence.

{
  const fixture = createFixture();

  firstMatchup(fixture)
    .is_completed = 0;

  expectInvalid(fixture);
}

// Missing actual points.
// Projected points cannot be substituted.

{
  const fixture = createFixture();

  const game = firstMatchup(fixture);

  delete getTeams(game)["0"]
    .team[1].team_points;

  expectInvalid(fixture);
}

// Invalid numeric score.

{
  const fixture = createFixture();

  const game = firstMatchup(fixture);

  const points =
    getTeams(game)["0"]
      .team[1].team_points;

  if (points) {
    points.total = "";
  }

  expectInvalid(fixture);
}

// Incorrect score coverage.

{
  const fixture = createFixture();

  const points =
    getTeams(firstMatchup(fixture))["0"]
      .team[1].team_points;

  if (points) {
    points.coverage_type = "season";
  }

  expectInvalid(fixture);
}

// Incorrect score week.

{
  const fixture = createFixture();

  const points =
    getTeams(firstMatchup(fixture))["0"]
      .team[1].team_points;

  if (points) {
    points.week = "14";
  }

  expectInvalid(fixture);
}

// Duplicate team identities.

{
  const fixture = createFixture();

  const game = firstMatchup(fixture);

  const participants = getTeams(game);

  participants["1"]
    .team[0][0].team_key = teams[0];

  expectInvalid(fixture);
}

// Incorrect matchup week.

{
  const fixture = createFixture();

  firstMatchup(fixture).week = "14";

  expectInvalid(fixture);
}

// Incorrect league.

{
  const fixture = createFixture();

  fixture.weeks[0].payload =
    payload(
      15,
      [matchup(15, 1, 8)],
      "888.l.888"
    );

  expectInvalid(fixture);
}

// Missing championship week.

{
  const fixture = createFixture();

  fixture.weeks.pop();

  expectInvalid(fixture);
}

// Duplicate postseason week.

{
  const fixture = createFixture();

  fixture.weeks[2] =
    fixture.weeks[1];

  expectInvalid(fixture);
}

// Championship incorrectly marked consolation.

{
  const fixture = createFixture();

  firstMatchup(fixture, 2)
    .is_consolation = 1;

  expectInvalid(fixture);
}

// Unverified league identity.

{
  const fixture = createFixture();

  fixture.leagueIdentityVerified = false;

  expectInvalid(fixture);
}

// Tied championship with official winner.

{
  const fixture = createFixture();

  const final =
    firstMatchup(fixture, 2);

  const participants =
    getTeams(final);

  const first =
    participants["0"]
      .team[1].team_points;

  const second =
    participants["1"]
      .team[1].team_points;

  if (first && second) {
    first.total = "125";
    second.total = "125";
  }

  const result =
    reconcileYahooPostseasonPayloads(
      fixture
    );

  assert.equal(
    result.evidenceReconciled,
    true
  );

  assert.equal(
    result.championTeamKey,
    teams[0]
  );
}

// All authorization safeguards remain disabled.

assert.equal(
  YAHOO_PLAYOFF_EXTRACTION_POLICY
    .sourceSchemaVerified,
  false
);

assert.equal(
  YAHOO_PLAYOFF_EXTRACTION_POLICY
    .liveRetrievalEnabled,
  false
);

assert.equal(
  YAHOO_PLAYOFF_EXTRACTION_POLICY
    .historicalRetention,
  false
);

assert.equal(
  YAHOO_PLAYOFF_EXTRACTION_POLICY
    .publicationEnabled,
  false
);

assert.equal(valid.yahooRequests, 0);
assert.equal(valid.databaseWrites, 0);

console.log(
  "PASS: Original postseason extraction regression"
);

console.log(
  "PASS: Nested numbered-object team extraction"
);

console.log(
  "PASS: Explicit single completion indicators"
);

console.log(
  "PASS: Conflicting completion evidence rejected"
);

console.log(
  "PASS: Four-matchup championship week extraction"
);

console.log(
  "PASS: Seven championship matchups reconciled"
);

console.log(
  "PASS: Eight consolation matchups excluded"
);

console.log(
  "PASS: Champion and runner-up reconciliation"
);

console.log(
  "PASS: Official tied championship winner"
);

console.log(
  "PASS: Actual scores separated from projections"
);

console.log(
  "PASS: Invalid score coverage rejected"
);

console.log(
  "PASS: Missing and conflicting evidence rejected"
);

console.log(
  "PASS: Unauthorized publication remains disabled"
);

console.log(
  "ALL PLAYOFF EXTRACTION TESTS PASSED"
);