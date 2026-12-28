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

// Batch C: exact authorized Yahoo roster evidence and advisory trade safeguards.
import { reconcileBltiHubIdentities } from "../lib/blti-hub-identity-reconciliation";
import { evaluateBltiUnifiedTrade } from "../lib/blti-unified-trade-engine";
import { suggestBltiUnifiedTrades } from "../lib/blti-unified-trade-suggestions";
import type { StandalonePlayer } from "../lib/blti-sleeper-player-source";

const leagueKey = "470.l.90718";
const yahooId = (id: string) =>
  "470.p." + (10001 + players.findIndex(player => player.id === id));
const yahooSnapshot = {
  ...snapshot,
  leagueKey,
  teams: teams.map((team, i) => ({
    ...team,
    id: leagueKey + ".t." + (i + 1),
    playerIds: team.playerIds.map(yahooId),
  })),
  players: players.map(player => ({ ...player, id: yahooId(player.id) })),
};
const identityCatalog: StandalonePlayer[] = players.map((player, i) => ({
  id: "independent-" + i,
  name: player.name,
  team: player.team,
  position: player.position,
  active: true,
  injuryStatus: null,
  status: "Active",
  depthChartOrder: 1,
  gsisId: null,
  yahooId: String(10001 + i),
  source: "sleeper",
}));
const identityInput = {
  snapshot: yahooSnapshot,
  catalog: identityCatalog,
  catalogRetrievedAt: new Date(now).toISOString(),
  expectedSeason: season,
  expectedLeagueKey: leagueKey,
  authorized: true,
  now,
};
assert.equal(reconcileBltiHubIdentities(identityInput).status, "ready");
assert.equal(reconcileBltiHubIdentities({
  ...identityInput, authorized: false,
}).status, "unavailable");
for (const invalid of [
  { ...yahooSnapshot, leagueKey: "470.l.99999" },
  { ...yahooSnapshot, teams: yahooSnapshot.teams.slice(1) },
  { ...yahooSnapshot, teams: yahooSnapshot.teams.map((team, i) => i === 0
    ? { ...team, id: "470.l.99999.t.1" } : team) },
  { ...yahooSnapshot, teams: yahooSnapshot.teams.map((team, i) => i === 1
    ? { ...team, playerIds: [...team.playerIds, yahooSnapshot.teams[0].playerIds[0]] } : team) },
  { ...yahooSnapshot, players: yahooSnapshot.players.map((player, i) => i === 0
    ? { ...player, id: player.id.replace("470.", "461.") } : player) },
  { ...yahooSnapshot, players: [...yahooSnapshot.players, {
    ...yahooSnapshot.players[0], id: yahooSnapshot.players[0].id.split(".").pop()!,
  }] },
]) {
  assert.equal(reconcileBltiHubIdentities({
    ...identityInput, snapshot: invalid,
  }).status, "unavailable");
}

const direct = {
  season, snapshotId: snapshot.snapshotId, calculatedAt: snapshot.calculatedAt,
  players, rosterA: teams[0].playerIds, rosterB: teams[1].playerIds,
  allRosteredPlayerIds: teams.flatMap(team => team.playerIds),
  lineupSettings: BLTI_DEFAULT_LINEUP,
  rosterOwnershipVerified: true, lineupSettingsVerified: false,
  waiverPoolVerified: false, waiverPlayerIds: [],
  trade: { a: request.a, b: request.b }, now,
};
const advisory = evaluateBltiUnifiedTrade(direct);
assert.equal(advisory.status, "calculated");
assert.equal(advisory.assessment?.gap, 18);
assert.equal(advisory.assessment?.lineupA, null);
assert.equal(advisory.assessment?.lineupB, null);
assert.equal(advisory.assessment?.lineupSettingsVerified, false);
assert.equal(advisory.assessment?.provisional, true);
assert.match(advisory.assessment?.goodFaith ?? "", /commissioner review/);
assert.equal(advisory.officialRulingsEnabled, false);
assert.ok(advisory.assessment?.warnings.some(w => w.includes("coverage")));
assert.ok(advisory.assessment?.warnings.some(w => w.includes("unverified")));
assert.equal(evaluateBltiUnifiedTrade({
  ...direct, rosterOwnershipVerified: false,
}).status, "unavailable");
assert.equal(validateBltiUnifiedSnapshot({
  ...snapshot, lineupSettingsVerified: false,
}, season, now).valid, false); // Publication/storage gates remain stricter.
assert.equal(evaluateBltiUnifiedTrade({
  ...direct, allRosteredPlayerIds: [...direct.allRosteredPlayerIds, "unknown"],
}).status, "unavailable");
assert.equal(evaluateBltiUnifiedTrade({
  ...direct, trade: { a: ["team-3-rb"], b: request.b },
}).status, "unavailable");
const counterofferInput = { ...direct, trade: { a: request.a, b: ["team-2-wr"] } };
const alternatives = suggestBltiUnifiedTrades(counterofferInput);
assert.ok(alternatives.length > 0);
for (const alternative of alternatives) {
  const checked = evaluateBltiUnifiedTrade({ ...counterofferInput, trade: alternative.trade });
  assert.equal(checked.assessment?.gap, alternative.gap);
  assert.ok(alternative.gap < 30 && alternative.withinThreshold);
  assert.equal(checked.officialRulingsEnabled, false);
  assert.equal(checked.assessment?.lineupA, null);
  assert.equal(checked.assessment?.lineupB, null);
}
console.log("PASS: BLTI 4.6 roster identity, ownership and advisory trade safeguards.");
