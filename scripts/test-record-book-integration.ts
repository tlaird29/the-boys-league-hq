
import assert from "node:assert/strict";

import {
  ACTIVE_MANAGERS,
} from "../lib/league-managers";

import {
  calculateAllTimeRecords,
} from "../lib/all-time-records";

import {
  type HistoricalGame,
} from "../lib/lifetime-records";

import {
  evaluateRecordBookPublication,
  type RecordBookPublicationEvidence,
} from "../lib/record-book-publication";

const managerA = ACTIVE_MANAGERS[0];
const managerB = ACTIVE_MANAGERS[1];

const formerManagerId =
  "fictional-former-manager";

function game(
  season: number,
  week: number,
  opponentId: string,
  pointsA: number,
  pointsB: number,
  isPlayoffs = false
): HistoricalGame {
  return {
    season,
    week,
    isPlayoffs,

    a: {
      managerId: managerA.id,
      teamName: "Fictional Team A",
      points: pointsA,
    },

    b: {
      managerId: opponentId,
      teamName: "Fictional Opponent",
      points: pointsB,
    },

    winnerManagerId:
      pointsA > pointsB
        ? managerA.id
        : pointsB > pointsA
          ? opponentId
          : null,
  };
}

const games: HistoricalGame[] = [
  game(2020, 13, managerB.id, 150, 100),
  game(2020, 14, managerB.id, 140, 120, true),
  game(2021, 1, formerManagerId, 130, 100),
  game(2021, 2, managerB.id, 100, 100),
  game(2021, 3, managerB.id, 90, 110),
];

const records =
  calculateAllTimeRecords(games);

const profile =
  records.managerProfiles.find(
    item => item.managerId === managerA.id
  );

assert.ok(profile?.statistics);

const stats = profile.statistics;

assert.equal(stats.career.games, 5);
assert.equal(stats.career.wins, 3);
assert.equal(stats.career.losses, 1);
assert.equal(stats.career.ties, 1);

assert.equal(stats.career.pointsFor, 610);
assert.equal(stats.career.pointsAgainst, 530);

assert.equal(stats.career.pointsPerGame, 122);
assert.equal(stats.career.winPercentage, 70);

assert.equal(stats.regularSeason.games, 4);
assert.equal(stats.regularSeason.wins, 2);

assert.equal(stats.playoffs.games, 1);
assert.equal(stats.playoffs.wins, 1);

assert.equal(stats.longestWinStreak, 3);
assert.equal(stats.longestLossStreak, 1);

assert.equal(stats.seasonsPlayed, 2);

assert.equal(
  records.managerProfiles.some(
    item =>
      String(item.managerId) === formerManagerId
  ),
  false
);

assert.equal(
  profile.headToHead.some(
    item =>
      String(item.opponentId) === formerManagerId
  ),
  false
);

const rivalry =
  profile.headToHead.find(
    item => item.opponentId === managerB.id
  );

assert.ok(rivalry);

assert.equal(rivalry.games, 4);
assert.equal(rivalry.wins, 2);

assert.equal(
  records.records.allTime.highestWeeklyScores[0].points,
  150
);

assert.equal(
  records.records.allTime.lowestWeeklyScores[0].points,
  90
);

assert.equal(
  records.records.allTime.mostPointsInCompletedSeason.length,
  0
);

assert.throws(
  () => calculateAllTimeRecords([
    ...games,
    games[0],
  ]),
  /Duplicate historical team appearance/
);

console.log("PASS: Official career calculations");
console.log("PASS: Former manager handling");
console.log("PASS: Cross-season winning streaks");
console.log("PASS: Regular and playoff statistics");
console.log("PASS: Duplicate matchup rejection");
console.log("PASS: Incomplete season exclusion");

const valid: RecordBookPublicationEvidence = {
  permissions: {
    personalRetrieval: true,
    historicalRetention: true,
    leaguePublication: true,
  },

  source: "yahoo",
  status: "verified",
  verified: true,
  publicationAuthorized: true,
  coveragePercentage: 100,
  recordsAvailable: true,
};

// Synthetic positive control only.
// This does not authorize real Yahoo data.

assert.equal(
  evaluateRecordBookPublication(valid).allowed,
  true
);

const invalidCases:
  RecordBookPublicationEvidence[] = [
    {
      ...valid,
      permissions: {
        ...valid.permissions,
        personalRetrieval: false,
      },
    },
    {
      ...valid,
      permissions: {
        ...valid.permissions,
        historicalRetention: false,
      },
    },
    {
      ...valid,
      permissions: {
        ...valid.permissions,
        leaguePublication: false,
      },
    },
    {
      ...valid,
      source: "none",
    },
    {
      ...valid,
      status: "needs-review",
    },
    {
      ...valid,
      verified: false,
    },
    {
      ...valid,
      publicationAuthorized: false,
    },
    {
      ...valid,
      coveragePercentage: 99,
    },
    {
      ...valid,
      coveragePercentage: 101,
    },
    {
      ...valid,
      coveragePercentage: NaN,
    },
    {
      ...valid,
      recordsAvailable: false,
    },
  ];

for (const evidence of invalidCases) {
  const review =
    evaluateRecordBookPublication(evidence);

  assert.equal(review.allowed, false);
  assert.ok(review.issues.length > 0);
}

console.log("PASS: Publication gate positive control");
console.log("PASS: All publication rejection scenarios");

console.log(
  "RECORD BOOK INTEGRATION TESTS PASSED"
);

console.log("Yahoo requests: 0");
console.log("Database writes: 0");
console.log("Emails sent: 0");
