
import {
  fetchNflversePlayerWeeks,
} from "../lib/nflverse-player-source";

import {
  buildNflPerformanceProfiles,
  calculateBoysFantasyScore,
} from "../lib/nflverse-performance";

import {
  calculateKickerPoints,
  calculateDefensePointsAllowed,
  LEAGUE_SCORING_SETTINGS,
} from "../lib/league-scoring-settings";

import {
  calculateBoysDefensePoints,
} from "../lib/league-defense-scoring";

function assert(
  condition: boolean,
  message: string
) {
  if (!condition) {
    throw new Error(message);
  }
}

function check(
  name: string,
  actual: number,
  expected: number
) {
  assert(
    Math.abs(actual - expected) < 0.000001,
    `${name}: expected ${expected}, received ${actual}`
  );

  console.log(
    `PASS: ${name} (${actual})`
  );
}

async function main() {
  console.log(
    "THE BOYS LEAGUE HQ"
  );

  console.log(
    "NFLVERSE LIVE INTEGRATION TEST"
  );

  console.log(
    "================================"
  );

  const season = Number(
    process.env.NFLVERSE_TEST_SEASON ??
    "2025"
  );

  console.log(
    `Testing NFL season: ${season}`
  );

  console.log(
    "Downloading real NFL statistics..."
  );

  const dataset =
    await fetchNflversePlayerWeeks(
      season
    );

  console.log(
    `Source: ${dataset.source}`
  );

  console.log(
    `Source URL: ${dataset.sourceUrl}`
  );

  console.log(
    `Downloaded bytes: ${dataset.totalBytes}`
  );

  console.log(
    `Source rows: ${dataset.sourceRows}`
  );

  console.log(
    `Eligible player weeks: ${dataset.playerWeeks}`
  );

  console.log(
    `Excluded rows: ${dataset.excludedRows}`
  );

  console.log(
    `Source last modified: ${
      dataset.sourceLastModified ??
      "Not supplied"
    }`
  );

  assert(
    dataset.playerWeeks > 0,
    "No NFL player records retrieved."
  );

  const regularSeason =
    dataset.players.filter(
      game => game.seasonType === "REG"
    );

  assert(
    regularSeason.length > 0,
    "No regular-season records retrieved."
  );

  const throughWeek =
    Math.max(
      ...regularSeason.map(
        game => game.week
      )
    );

  const profiles =
    buildNflPerformanceProfiles(
      regularSeason,
      season,
      throughWeek
    );

  console.log(
    `Latest recorded week: ${throughWeek}`
  );

  console.log(
    `Unique player profiles: ${profiles.totalPlayers}`
  );

  console.log(
    `Complete scoring profiles: ${
      profiles.completeScoringProfiles
    }`
  );

  console.log(
    `Incomplete scoring profiles: ${
      profiles.incompleteScoringProfiles
    }`
  );

  assert(
    profiles.totalPlayers >= 100,
    "Unexpectedly low player coverage."
  );

  const positions = [
    "QB",
    "RB",
    "WR",
    "TE",
  ] as const;

  for (const position of positions) {
    const players =
      profiles.players.filter(
        player =>
          player.position === position
      );

    assert(
      players.length > 0,
      `Missing position: ${position}`
    );

    console.log(
      `${position} coverage: ${players.length}`
    );

    console.log(
      `Top recorded weighted averages — ${position}`
    );

    for (
      const player of players.slice(0, 5)
    ) {
      console.log(
        `${player.playerName}: ${
          player.weightedRecentAverage
        } points across ${
          player.recordedGames
        } recorded games`
      );
    }
  }

  console.log(
    "================================"
  );

  console.log(
    "CUSTOM SCORING ACCURACY TESTS"
  );

  type ScoringSample =
    Parameters<typeof calculateBoysFantasyScore>[0];

  const sample: ScoringSample = {
    playerId: "fictional-scoring-test",

    playerName: "Scoring Test Player",

    position: "QB",

    team: "TEST",

    season: 2026,

    week: 1,

    seasonType: "REG",

    passingYards: 0,

    passingTouchdowns: 0,

    interceptions: 0,

    passingAttempts: 0,

    passingTwoPointConversions: 0,

    rushingYards: 0,

    rushingTouchdowns: 0,

    carries: 0,

    rushingTwoPointConversions: 0,

    receptions: 0,

    targets: 0,

    receivingYards: 0,

    receivingTouchdowns: 0,

    receivingTwoPointConversions: 0,

    fumblesLost: 0,

    returnTouchdowns: 0,

    offensiveFumbleReturnTouchdowns: 0,
  };

  function score(
    changes: Partial<ScoringSample>
  ) {
    return calculateBoysFantasyScore({
      ...sample,
      ...changes,
    }).points;
  }

  check(
    "Passing touchdown",
    score({
      passingTouchdowns: 1,
    }),
    6
  );

  check(
    "Interception",
    score({
      interceptions: 1,
    }),
    -1
  );

  check(
    "Passing yards",
    score({
      passingYards: 275,
    }),
    11
  );

  check(
    "Fractional passing points",
    score({
      passingYards: 253,
    }),
    10.12
  );

  check(
    "Complete quarterback performance",
    score({
      passingYards: 275,
      passingTouchdowns: 3,
      interceptions: 1,
      rushingYards: 25,
    }),
    30.5
  );

  check(
    "Rushing touchdown",
    score({
      rushingTouchdowns: 1,
    }),
    6
  );

  check(
    "Rushing yards",
    score({
      rushingYards: 87,
    }),
    8.7
  );

  check(
    "Negative rushing yards",
    score({
      rushingYards: -5,
    }),
    -0.5
  );

  check(
    "Full PPR",
    score({
      receptions: 8,
    }),
    8
  );

  check(
    "Receiving yards",
    score({
      receivingYards: 125,
    }),
    12.5
  );

  check(
    "Receiving touchdown",
    score({
      receivingTouchdowns: 1,
    }),
    6
  );

  check(
    "Return touchdown",
    score({
      returnTouchdowns: 1,
    }),
    6
  );

  check(
    "Offensive fumble return touchdown",
    score({
      offensiveFumbleReturnTouchdowns: 1,
    }),
    6
  );

  check(
    "Lost fumble",
    score({
      fumblesLost: 1,
    }),
    -2
  );

  check(
    "Two-point conversion",
    score({
      receivingTwoPointConversions: 1,
    }),
    2
  );

  check(
    "Complete running back performance",
    score({
      position: "RB",
      rushingYards: 100,
      rushingTouchdowns: 1,
      receptions: 5,
      receivingYards: 40,
      fumblesLost: 1,
    }),
    23
  );

  check(
    "Fractional field goal scoring",
    calculateKickerPoints(
      [57],
      0,
      0
    ),
    5.7
  );

  check(
    "Missed extra point",
    calculateKickerPoints(
      [],
      0,
      1
    ),
    -1
  );

  check(
    "Complete kicker performance",
    calculateKickerPoints(
      [27, 43, 56],
      3,
      1
    ),
    14.6
  );

  const defensiveTiers = [
    [0, 10],
    [1, 7],
    [6, 7],
    [7, 4],
    [13, 4],
    [14, 1],
    [20, 1],
    [21, 0],
    [27, 0],
    [28, -1],
    [34, -1],
    [35, -4],
    [60, -4],
  ];

  for (
    const [allowed, expected]
    of defensiveTiers
  ) {
    check(
      `Defense allowing ${allowed} points`,
      calculateDefensePointsAllowed(
        allowed
      ),
      expected
    );
  }

  check(
    "Complete defensive performance",
    calculateBoysDefensePoints({
      teamId: "TEST",
      season: 2026,
      week: 1,
      fantasyPointsAllowed: 17,
      sacks: 3,
      interceptions: 1,
      fumbleRecoveries: 1,
      defensiveTouchdowns: 0,
      safeties: 0,
      blockedKicks: 0,
      returnTouchdowns: 0,
      tacklesForLoss: 5,
      extraPointsReturned: 0,
    }),
    13
  );

  const missingCategories =
    calculateBoysFantasyScore({
      ...sample,

      returnTouchdowns: undefined,

      offensiveFumbleReturnTouchdowns:
        undefined,
    });

  assert(
    !missingCategories
      .scoringCategoriesComplete,
    "Missing categories were not detected."
  );

  assert(
    !missingCategories
      .readyForOfficialValuation,
    "Incomplete scoring incorrectly authorized."
  );

  console.log(
    "PASS: Missing scoring category protection"
  );

  console.log(
    "================================"
  );

  console.log(
    "LIVE NFL DATA RETRIEVAL PASSED"
  );

  console.log(
    "CUSTOM SCORING CHECKS PASSED"
  );

  console.log(
    `Scoring version: ${
      LEAGUE_SCORING_SETTINGS.version
    }`
  );

  console.log(
    "Official trade rulings remain disabled."
  );

  console.log(
    "No Yahoo requests, AI requests or database writes."
  );
}

main().catch(error => {
  console.error(
    "NFLVERSE INTEGRATION TEST FAILED"
  );

  console.error(error);

  process.exitCode = 1;
});
