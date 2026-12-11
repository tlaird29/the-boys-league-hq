import assert from "node:assert/strict";

import {
  validateBltiUnifiedSnapshot,
  type BltiUnifiedSnapshot,
} from "../lib/blti-unified-snapshot";

import {
  evaluateBltiHubTrade,
} from "../lib/blti-unified-hub-service";

import {
  BLTI_DEFAULT_LINEUP,
} from "../lib/blti-full-lineup";

import type {
  BltiUnifiedPlayer,
} from "../lib/blti-unified-pipeline";

const now =
  Date.parse("2026-12-11T12:00:00Z");

const season = 2026;

const players: BltiUnifiedPlayer[] = [];

const teams: BltiUnifiedSnapshot["teams"] = [];

for (let index = 0; index < 10; index++) {
  const teamId = `team-${index + 1}`;

  const roster: BltiUnifiedPlayer[] = [
    {
      id: `${teamId}-rb`,
      name: `${teamId} Running Back`,
      team: "FIX",
      position: "RB",
      season,
      grade: index === 0 ? 95 : 60,
      projectedPointsPerGame: 18,
      classification: "Fixture",
      confidence: "corroborated",
    },
    {
      id: `${teamId}-wr`,
      name: `${teamId} Wide Receiver`,
      team: "FIX",
      position: "WR",
      season,
      grade: 65,
      projectedPointsPerGame: 16,
      classification: "Fixture",
      confidence: "corroborated",
    },
    {
      id: `${teamId}-te`,
      name: `${teamId} Tight End`,
      team: "FIX",
      position: "TE",
      season,
      grade: 60,
      projectedPointsPerGame: 14,
      classification: "Fixture",
      confidence: "corroborated",
    },
    {
      id: `${teamId}-qb`,
      name: `${teamId} Quarterback`,
      team: "FIX",
      position: "QB",
      season,
      grade: 50,
      projectedPointsPerGame: 20,
      classification: "Fixture",
      confidence: "corroborated",
    },
    {
      id: `${teamId}-k`,
      name: `${teamId} Kicker`,
      team: "FIX",
      position: "K",
      season,
      grade: 3,
      projectedPointsPerGame: 8,
      classification: "Fixture",
      confidence: "corroborated",
    },
    {
      id: `${teamId}-def`,
      name: `${teamId} Defense`,
      team: "FIX",
      position: "DEF",
      season,
      grade: 8,
      projectedPointsPerGame: 8,
      classification: "Fixture",
      confidence: "corroborated",
    },
  ];

  players.push(...roster);

  teams.push({
    id: teamId,
    name: `Fixture Team ${index + 1}`,
    playerIds: roster.map(
      player => player.id
    ),
  });
}

const snapshot: BltiUnifiedSnapshot = {
  snapshotId: "final-integration-fixture",
  season,
  leagueKey: "fixture-league",
  throughWeek: 13,
  calculatedAt: new Date(now).toISOString(),

  sourceAuthorized: true,
  publicationAuthorized: true,
  historicalCalibrationVerified: false,
  rosterOwnershipVerified: true,
  lineupSettingsVerified: true,

  waiverPoolVerified: false,
  waiverPlayerIds: [],

  players,
  teams,

  lineupSettings: BLTI_DEFAULT_LINEUP,
};

assert.equal(
  validateBltiUnifiedSnapshot(
    snapshot,
    season,
    now
  ).valid,
  true
);

const request = {
  snapshotId: snapshot.snapshotId,
  teamA: "team-1",
  teamB: "team-2",
  a: ["team-1-rb"],
  b: ["team-2-wr", "team-2-te"],
};

const trade = evaluateBltiHubTrade(
  snapshot,
  request,
  season,
  now
);

assert.equal(trade.status, "calculated");

assert.equal(
  trade.assessment?.adjustedA,
  95
);

assert.equal(
  trade.assessment?.adjustedB,
  113
);

assert.equal(
  trade.assessment?.gap,
  18
);

assert.equal(
  trade.assessment?.withinThreshold,
  true
);

const wrongOwner = evaluateBltiHubTrade(
  snapshot,
  {
    ...request,
    a: ["team-3-rb"],
  },
  season,
  now
);

assert.equal(
  wrongOwner.status,
  "unavailable"
);

const sameTeam = evaluateBltiHubTrade(
  snapshot,
  {
    ...request,
    teamB: "team-1",
  },
  season,
  now
);

assert.equal(
  sameTeam.status,
  "unavailable"
);

const duplicateOwnership = {
  ...snapshot,

  teams: snapshot.teams.map(team =>
    team.id === "team-2"
      ? {
          ...team,
          playerIds: [
            ...team.playerIds,
            "team-1-rb",
          ],
        }
      : team
  ),
};

assert.equal(
  validateBltiUnifiedSnapshot(
    duplicateOwnership,
    season,
    now
  ).valid,
  false
);

const wrongSeason = {
  ...snapshot,
  players: snapshot.players.map(player =>
    player.id === "team-1-rb"
      ? {
          ...player,
          season: 2025,
        }
      : player
  ),
};

assert.equal(
  validateBltiUnifiedSnapshot(
    wrongSeason,
    season,
    now
  ).valid,
  false
);

assert.equal(
  validateBltiUnifiedSnapshot(
    snapshot,
    2027,
    now
  ).valid,
  false
);

assert.equal(
  validateBltiUnifiedSnapshot(
    {
      ...snapshot,
      publicationAuthorized: false,
    },
    season,
    now
  ).valid,
  false
);

assert.equal(
  validateBltiUnifiedSnapshot(
    {
      ...snapshot,
      rosterOwnershipVerified: false,
    },
    season,
    now
  ).valid,
  false
);

assert.equal(
  validateBltiUnifiedSnapshot(
    snapshot,
    season,
    now + 72 * 3600000
  ).valid,
  false
);

assert.equal(
  trade.officialRulingsEnabled,
  false
);

console.table([
  {
    test: "Ten-team roster integration",
    passed: true,
  },
  {
    test: "No waiver dependency",
    passed: true,
  },
  {
    test: "Elite RB for WR and TE",
    gap: trade.assessment?.gap,
    passed: true,
  },
  {
    test: "Incorrect player ownership rejected",
    passed: true,
  },
  {
    test: "Duplicate ownership rejected",
    passed: true,
  },
  {
    test: "Previous-season grades rejected",
    passed: true,
  },
  {
    test: "Unauthorized publication rejected",
    passed: true,
  },
  {
    test: "Stale valuations rejected",
    passed: true,
  },
]);

console.log(
  "BLTI roster integration tests passed."
);