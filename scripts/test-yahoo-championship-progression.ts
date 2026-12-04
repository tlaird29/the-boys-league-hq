import assert from "node:assert/strict";

import {
  reconcileChampionshipProgression,
  CHAMPIONSHIP_PROGRESSION_POLICY,
} from "../lib/yahoo-championship-progression";

import type {
  OfficialPostseasonMatchup,
} from "../lib/yahoo-official-playoff-evidence";

const leagueKey = "999.l.999";

const teams = Array.from(
  { length: 10 },
  (_, index) =>
    `${leagueKey}.t.${index + 1}`
);

function game(
  week: number,
  first: number,
  second: number,
  bracket:
    OfficialPostseasonMatchup["bracket"] =
      "championship"
): OfficialPostseasonMatchup {
  return {
    week,
    leagueKey,

    teamKeys: [
      teams[first - 1],
      teams[second - 1],
    ],

    scores: [150, 100],

    completed: true,

    bracket,

    officialWinnerTeamKey:
      teams[first - 1],
  };
}

function fixture() {
  return {
    leagueKey,
    leagueIdentityVerified: true,
    playoffStartWeek: 15,
    leagueEndWeek: 17,
    numberOfPlayoffTeams: 8,
    regularSeasonTeamKeys: [...teams],
    completedWeeks: [15, 16, 17],

    matchups: [
      // Quarterfinals.
      game(15, 1, 8),
      game(15, 2, 7),
      game(15, 3, 6),
      game(15, 4, 5),

      // Semifinals and placement games.
      game(16, 1, 4),
      game(16, 2, 3),
      game(16, 5, 8),
      game(16, 6, 7),

      // Championship and placement games.
      game(17, 1, 2),
      game(17, 3, 4),
      game(17, 5, 6),
      game(17, 7, 8),
    ],
  };
}

type Fixture = ReturnType<typeof fixture>;

function expectInvalid(input: Fixture) {
  const result =
    reconcileChampionshipProgression(
      input
    );

  assert.equal(
    result.progressionReconciled,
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

  assert.equal(
    result.classifiedMatchups.length,
    0
  );

  assert.ok(
    result.issues.length > 0
  );
}

// Primary fixture:
// Twelve playoff-marked games, but only
// seven actual championship advancement games.

const original = fixture();

const valid =
  reconcileChampionshipProgression(
    original
  );

assert.equal(
  valid.progressionReconciled,
  true
);

assert.equal(
  valid.issues.length,
  0
);

assert.equal(
  valid.classifiedMatchups.length,
  12
);

assert.equal(
  valid.championshipMatchupCount,
  7
);

assert.equal(
  valid.placementMatchupCount,
  5
);

assert.equal(
  valid.explicitConsolationMatchupCount,
  0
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

assert.deepEqual(
  valid.rounds.map(
    round =>
      round.championshipMatchupCount
  ),
  [4, 2, 1]
);

assert.deepEqual(
  valid.rounds.map(
    round =>
      round.placementMatchupCount
  ),
  [0, 2, 3]
);

assert.deepEqual(
  valid.rounds.map(
    round =>
      round.eligibleTeamKeys.length
  ),
  [8, 4, 2]
);

assert.deepEqual(
  valid.rounds.map(
    round =>
      round.advancingTeamKeys.length
  ),
  [4, 2, 1]
);

// Original source classification is preserved.

assert.ok(
  valid.classifiedMatchups.every(
    matchup =>
      matchup.bracket === "championship"
  )
);

assert.ok(
  original.matchups.every(
    matchup =>
      !("progressionRole" in matchup)
  )
);

// Matchup ordering cannot affect results.

{
  const input = fixture();

  input.matchups.reverse();

  const result =
    reconcileChampionshipProgression(
      input
    );

  assert.equal(
    result.progressionReconciled,
    true
  );

  assert.equal(
    result.championTeamKey,
    teams[0]
  );

  assert.equal(
    result.placementMatchupCount,
    5
  );
}

// Explicit consolation games are separate
// from inferred placement games.

{
  const input = fixture();

  input.matchups.push(
    game(15, 9, 10, "consolation"),
    game(16, 9, 10, "consolation"),
    game(17, 9, 10, "consolation")
  );

  const result =
    reconcileChampionshipProgression(
      input
    );

  assert.equal(
    result.progressionReconciled,
    true
  );

  assert.equal(
    result.championshipMatchupCount,
    7
  );

  assert.equal(
    result.placementMatchupCount,
    5
  );

  assert.equal(
    result.explicitConsolationMatchupCount,
    3
  );
}

// Placement games may carry explicit
// consolation indicators.

{
  const input = fixture();

  input.matchups[6].bracket =
    "consolation";

  input.matchups[7].bracket =
    "consolation";

  const result =
    reconcileChampionshipProgression(
      input
    );

  assert.equal(
    result.progressionReconciled,
    true
  );

  assert.equal(
    result.placementMatchupCount,
    3
  );

  assert.equal(
    result.explicitConsolationMatchupCount,
    2
  );
}

// Missing placement games do not invalidate
// a complete championship advancement path.

{
  const input = fixture();

  input.matchups =
    input.matchups.filter(
      (_, index) =>
        [0, 1, 2, 3, 4, 5, 8]
          .includes(index)
    );

  const result =
    reconcileChampionshipProgression(
      input
    );

  assert.equal(
    result.progressionReconciled,
    true
  );

  assert.equal(
    result.championshipMatchupCount,
    7
  );

  assert.equal(
    result.placementMatchupCount,
    0
  );
}

// Official tied championship winner.

{
  const input = fixture();

  input.matchups[8].scores =
    [125, 125];

  const result =
    reconcileChampionshipProgression(
      input
    );

  assert.equal(
    result.progressionReconciled,
    true
  );

  assert.equal(
    result.championTeamKey,
    teams[0]
  );
}

// The second participant can be
// the official championship winner.

{
  const input = fixture();

  input.matchups[8].scores =
    [100, 150];

  input.matchups[8]
    .officialWinnerTeamKey = teams[1];

  const result =
    reconcileChampionshipProgression(
      input
    );

  assert.equal(
    result.progressionReconciled,
    true
  );

  assert.equal(
    result.championTeamKey,
    teams[1]
  );

  assert.equal(
    result.runnerUpTeamKey,
    teams[0]
  );
}

// Missing quarterfinal.

{
  const input = fixture();

  input.matchups.splice(0, 1);

  expectInvalid(input);
}

// Missing semifinal.

{
  const input = fixture();

  input.matchups.splice(4, 1);

  expectInvalid(input);
}

// Missing championship.

{
  const input = fixture();

  input.matchups.splice(8, 1);

  expectInvalid(input);
}

// An eliminated team cannot advance.

{
  const input = fixture();

  input.matchups[4] =
    game(16, 1, 5);

  input.matchups[6] =
    game(16, 4, 8);

  expectInvalid(input);
}

// A semifinal loser cannot replace
// a championship finalist.

{
  const input = fixture();

  input.matchups[8] =
    game(17, 1, 3);

  input.matchups[9] =
    game(17, 2, 4);

  expectInvalid(input);
}

// Duplicate weekly participant.

{
  const input = fixture();

  input.matchups[9] =
    game(17, 1, 4);

  expectInvalid(input);
}

// Duplicate matchup.

{
  const input = fixture();

  input.matchups.push(
    game(17, 1, 2)
  );

  expectInvalid(input);
}

// Missing official winner.

{
  const input = fixture();

  input.matchups[8]
    .officialWinnerTeamKey = null;

  expectInvalid(input);
}

// Winner is not a participant.

{
  const input = fixture();

  input.matchups[8]
    .officialWinnerTeamKey = teams[9];

  expectInvalid(input);
}

// Official winner conflicts with scores.

{
  const input = fixture();

  input.matchups[8]
    .officialWinnerTeamKey = teams[1];

  expectInvalid(input);
}

// Unfinished championship.

{
  const input = fixture();

  input.matchups[8].completed = false;

  expectInvalid(input);
}

// Invalid actual scores.

{
  const input = fixture();

  input.matchups[8].scores =
    [Number.NaN, 100];

  expectInvalid(input);
}

// Missing explicit playoff classification.

{
  const input = fixture();

  input.matchups[8].bracket =
    "unknown";

  expectInvalid(input);
}

// Championship incorrectly marked
// as explicit consolation.

{
  const input = fixture();

  input.matchups[8].bracket =
    "consolation";

  expectInvalid(input);
}

// Non-playoff teams cannot be accepted
// as playoff-marked placement teams.

{
  const input = fixture();

  input.matchups.push(
    game(17, 9, 10)
  );

  expectInvalid(input);
}

// Incorrect league identity.

{
  const input = fixture();

  input.matchups[8].leagueKey =
    "888.l.888";

  expectInvalid(input);
}

// Foreign team identity.

{
  const input = fixture();

  input.matchups[8].teamKeys = [
    teams[0],
    "888.l.888.t.2",
  ];

  expectInvalid(input);
}

// Duplicate league team identity.

{
  const input = fixture();

  input.regularSeasonTeamKeys[9] =
    teams[0];

  expectInvalid(input);
}

// Incomplete league team directory.

{
  const input = fixture();

  input.regularSeasonTeamKeys.pop();

  expectInvalid(input);
}

// Unverified league identity.

{
  const input = fixture();

  input.leagueIdentityVerified = false;

  expectInvalid(input);
}

// Missing completed week.

{
  const input = fixture();

  input.completedWeeks = [15, 16];

  expectInvalid(input);
}

// Duplicate completed week.

{
  const input = fixture();

  input.completedWeeks = [15, 16, 16];

  expectInvalid(input);
}

// Unexpected postseason week.

{
  const input = fixture();

  input.matchups[8].week = 18;

  expectInvalid(input);
}

// Unsupported playoff format.

{
  const input = fixture();

  input.numberOfPlayoffTeams = 6;

  expectInvalid(input);
}

// Invalid postseason boundaries.

{
  const input = fixture();

  input.leagueEndWeek = 18;

  expectInvalid(input);
}

// No publication or live retrieval
// authorization is granted by reconciliation.

assert.equal(
  valid.sourceSchemaVerified,
  false
);

assert.equal(
  valid.liveYahooEvidenceVerified,
  false
);

assert.equal(
  valid.officialChampionshipVerified,
  false
);

assert.equal(
  valid.championshipPublicationAuthorized,
  false
);

assert.equal(
  valid.liveRetrievalEnabled,
  false
);

assert.equal(
  valid.historicalRetention,
  false
);

assert.equal(
  valid.publicationEnabled,
  false
);

assert.equal(valid.yahooRequests, 0);
assert.equal(valid.databaseWrites, 0);

assert.equal(
  CHAMPIONSHIP_PROGRESSION_POLICY
    .allowScoreInferredWinner,
  false
);

assert.equal(
  CHAMPIONSHIP_PROGRESSION_POLICY
    .liveRetrievalEnabled,
  false
);

assert.equal(
  CHAMPIONSHIP_PROGRESSION_POLICY
    .historicalRetention,
  false
);

assert.equal(
  CHAMPIONSHIP_PROGRESSION_POLICY
    .publicationEnabled,
  false
);

console.log(
  "PASS: Twelve playoff-marked matchups reconciled"
);

console.log(
  "PASS: Seven championship advancement games"
);

console.log(
  "PASS: Five placement games separated"
);

console.log(
  "PASS: Four-two-one championship progression"
);

console.log(
  "PASS: Original source classifications preserved"
);

console.log(
  "PASS: Explicit consolation games separated"
);

console.log(
  "PASS: Official champion and runner-up reconciliation"
);

console.log(
  "PASS: Official tied championship winner"
);

console.log(
  "PASS: Invalid advancement paths rejected"
);

console.log(
  "PASS: Missing and conflicting evidence rejected"
);

console.log(
  "PASS: Live retrieval and publication remain disabled"
);

console.log(
  "ALL CHAMPIONSHIP PROGRESSION TESTS PASSED"
);