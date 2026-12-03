import assert from "node:assert/strict";

import {
  calculateFullSeasonStatistics,
  FULL_SEASON_STATISTICS_POLICY,
} from "../lib/yahoo-full-season-statistics";

import type {
  LiveWeekResult,
} from "../lib/yahoo-live-statistics";

import type {
  SeasonCoverageInput,
} from "../lib/yahoo-season-coverage";

const historical: SeasonCoverageInput = {
  season: 2025,
  startWeek: 1,
  regularSeasonEndWeek: 14,
  championshipWeek: 17,
  completedThroughWeek: 17,
};

function team(
  index: number,
  points: number
) {
  return {
    key: `fixture.t.${index}`,
    name: `Fictional Team ${index}`,
    points,
  };
}

function regularWeek(
  week: number
): LiveWeekResult {
  return {
    week,
    scoringFinal: true,

    games: Array.from(
      { length: 5 },
      (_, index) => ({
        week,
        isPlayoffs: false,

        a: team(
          index * 2 + 1,
          150 - index * 10
        ),

        b: team(
          index * 2 + 2,
          100 - index * 5
        ),
      })
    ),
  };
}

function playoffWeek(
  week: number,
  matchupCount: number
): LiveWeekResult {
  return {
    week,
    scoringFinal: true,

    games: Array.from(
      { length: matchupCount },
      (_, index) => ({
        week,
        isPlayoffs: true,

        a: team(
          index * 2 + 1,
          200 - index * 10
        ),

        b: team(
          index * 2 + 2,
          100
        ),
      })
    ),
  };
}

const regularWeeks = Array.from(
  { length: 14 },
  (_, index) => regularWeek(index + 1)
);

const playoffWeeks = [
  playoffWeek(15, 3),
  playoffWeek(16, 2),
  playoffWeek(17, 1),
];

const complete = calculateFullSeasonStatistics(
  historical,
  [...regularWeeks, ...playoffWeeks]
);

assert.equal(
  complete.status,
  "regular-season-verified"
);

assert.equal(
  complete.regularSeasonVerified,
  true
);

assert.equal(
  complete.regularSeason.totalMatchups,
  70
);

assert.equal(
  complete.regularSeason.standings.length,
  10
);

assert.equal(
  complete.regularSeason.weeklyAwards.length,
  14
);

assert.equal(
  complete.regularSeason.totals.totalTeamGames,
  140
);

assert.equal(
  complete.regularSeason.totals.totalWins,
  70
);

assert.equal(
  complete.regularSeason.totals.totalLosses,
  70
);

assert.equal(
  complete.regularSeason.totals.totalTies,
  0
);

assert.equal(
  complete.regularSeason.totals.totalsReconciled,
  true
);

const first =
  complete.regularSeason.standings.find(
    item => item.key === "fixture.t.1"
  );

assert.ok(first);

assert.equal(first.games, 14);
assert.equal(first.wins, 14);
assert.equal(first.losses, 0);
assert.equal(first.pointsFor, 2100);
assert.equal(first.pointsAgainst, 1400);
assert.equal(first.pointsPerGame, 150);
assert.equal(first.pointDifferential, 700);
assert.equal(first.longestWinningStreak, 14);
assert.equal(first.goatAwards, 14);

const last =
  complete.regularSeason.standings.find(
    item => item.key === "fixture.t.10"
  );

assert.ok(last);

assert.equal(last.losses, 14);
assert.equal(last.bumAwards, 14);
assert.equal(last.longestLosingStreak, 14);

assert.equal(
  complete.regularSeason.superlatives
    .mostGoatTrophies[0].teamKey,
  "fixture.t.1"
);

assert.equal(
  complete.regularSeason.superlatives
    .mostBumTrophies[0].teamKey,
  "fixture.t.10"
);

assert.equal(
  complete.regularSeason.superlatives
    .highestSingleWeekScore[0].value,
  150
);

assert.equal(
  complete.playoffs.totalObservedMatchups,
  6
);

assert.deepEqual(
  complete.playoffs.observedWeeks,
  [15, 16, 17]
);

assert.equal(
  complete.playoffs.championshipVerified,
  false
);

assert.equal(
  complete.fullSeasonVerified,
  false
);

assert.equal(
  complete.regularSeason.awardsFinal,
  true
);

const current = calculateFullSeasonStatistics(
  {
    ...historical,
    season: 2026,
    completedThroughWeek: 12,
  },
  regularWeeks.slice(0, 12)
);

assert.equal(
  current.status,
  "season-to-date-verified"
);

assert.equal(
  current.regularSeason.totalMatchups,
  60
);

assert.equal(
  current.regularSeasonVerified,
  false
);

assert.equal(
  current.completedWeeksVerified,
  true
);

assert.equal(
  current.regularSeason.awardsFinal,
  false
);

const missing = calculateFullSeasonStatistics(
  historical,
  regularWeeks.filter(
    item => item.week !== 7
  )
);

assert.equal(missing.status, "partial");

assert.ok(
  missing.coverage.missingWeeks.includes(7)
);

assert.equal(
  missing.regularSeasonVerified,
  false
);

assert.equal(
  missing.regularSeason.awardsFinal,
  false
);

const duplicate = calculateFullSeasonStatistics(
  historical,
  [...regularWeeks, regularWeek(1)]
);

assert.ok(
  duplicate.coverage.invalidWeeks.includes(1)
);

assert.equal(
  duplicate.regularSeasonVerified,
  false
);

const invalidScoreWeeks =
  structuredClone(regularWeeks);

invalidScoreWeeks[3].games[0].a.points = NaN;

const invalidScore =
  calculateFullSeasonStatistics(
    historical,
    invalidScoreWeeks
  );

assert.ok(
  invalidScore.coverage.invalidWeeks.includes(4)
);

assert.equal(
  invalidScore.regularSeasonVerified,
  false
);

const changedIdentity =
  structuredClone(regularWeeks);

changedIdentity[5].games[0].a.key =
  "fixture.t.99";

const inconsistent =
  calculateFullSeasonStatistics(
    historical,
    changedIdentity
  );

assert.ok(
  inconsistent.coverage.invalidWeeks.includes(6)
);

assert.equal(
  inconsistent.regularSeasonVerified,
  false
);

const empty = calculateFullSeasonStatistics(
  historical,
  []
);

assert.equal(empty.status, "unavailable");

assert.equal(
  empty.regularSeason.standings.length,
  0
);

assert.equal(
  empty.regularSeason.superlatives
    .mostGoatTrophies.length,
  0
);

assert.equal(
  empty.regularSeason.totals.totalsReconciled,
  false
);

const tiedWeek = regularWeek(1);

tiedWeek.games[0].b.points =
  tiedWeek.games[0].a.points;

const tied = calculateFullSeasonStatistics(
  {
    ...historical,
    completedThroughWeek: 1,
  },
  [tiedWeek]
);

assert.equal(
  tied.regularSeason.totals.totalTies,
  2
);

assert.equal(
  tied.regularSeason.totals.totalWins,
  4
);

assert.equal(
  tied.regularSeason.totals.totalLosses,
  4
);

assert.equal(
  tied.regularSeason.weeklyAwards[0]
    .goats.length,
  2
);

assert.equal(
  tied.regularSeason.totals.totalsReconciled,
  true
);

assert.equal(
  FULL_SEASON_STATISTICS_POLICY
    .fullSeasonLiveRetrievalEnabled,
  false
);

assert.equal(
  FULL_SEASON_STATISTICS_POLICY
    .historicalRetention,
  false
);

assert.equal(
  FULL_SEASON_STATISTICS_POLICY
    .publicationEnabled,
  false
);

assert.equal(complete.yahooRequests, 0);
assert.equal(complete.databaseWrites, 0);

console.log("PASS: Full regular-season calculations");
console.log("PASS: Season-to-date calculations");
console.log("PASS: League scoring reconciliation");
console.log("PASS: Winning and losing streaks");
console.log("PASS: Season trophy totals");
console.log("PASS: Statistical superlatives");
console.log("PASS: Regular-season and playoff separation");
console.log("PASS: Missing and duplicate week protection");
console.log("PASS: Invalid score protection");
console.log("PASS: Team identity consistency");
console.log("PASS: Shared awards and tied games");
console.log("PASS: Empty data protection");
console.log("PASS: Retention and publication disabled");

console.log(
  "ALL FULL-SEASON STATISTICAL TESTS PASSED"
);