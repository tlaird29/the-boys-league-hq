import assert from "node:assert/strict";
import { buildBltiProvisionalDefenseGrades } from "../lib/blti-provisional-defense-grades";
import { combineBltiValuations } from "../lib/blti-combined-valuations";
import type { StandalonePlayer } from "../lib/blti-sleeper-player-source";
import type { NflScheduleGame } from "../lib/blti-nfl-completed-week";

type Evidence = NonNullable<
  Parameters<typeof buildBltiProvisionalDefenseGrades>[0]
>;

const teams = "ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS".split(" ");

const stamp = "2026-12-28T22:00:00Z";
const now = Date.parse(stamp);

const catalog: StandalonePlayer[] = teams.map(team => ({
  id: team,
  team,
  name: team + " Defense",
  position: "DEF",
  active: true,
  injuryStatus: null,
  status: "Active",
  depthChartOrder: null,
  gsisId: null,
  yahooId: null,
  source: "sleeper",
}));

const games: NflScheduleGame[] = [];

for (let week = 1; week <= 3; week++) {
  for (let i = 0; i < teams.length; i += 2) {
    games.push({
      gameId: week + ":" + i,
      season: 2026,
      week,
      gameType: "REG",
      homeTeam: teams[i],
      awayTeam: teams[i + 1],
      homeScore: 21,
      awayScore: 14,
    });
  }
}

const records = [1, 2, 3].flatMap(week =>
  teams.map((team, i) => ({
    team,
    week,
    sacks: 32 - i,
    interceptions: 1,
    fumbleRecoveries: 0,
    tacklesForLoss: 1,
    safeties: 0,
    blockedPunts: 0,
    blockedExtraPoints: 0,
    blockedFieldGoals: 0,
    defensiveTouchdowns: null,
    specialTeamsTouchdowns: null,
  }))
);

const evidence = {
  season: 2026,
  throughWeek: 3,
  retrievedAt: stamp,
  records,
} as Evidence;

const build = (
  e: Evidence | null = evidence,
  g = games,
  c = catalog,
  season = 2026
) => buildBltiProvisionalDefenseGrades(
  e, g, c, stamp, season, 3, now
);

const result = build();

assert.equal(result.status, "experimental");
assert.equal(result.players.length, 32);
assert.equal(result.players[0].id, "ARI");
assert.equal(result.players[10].grade, 3);

assert.ok(
  result.players.every(p => p.grade >= 0 && p.grade <= 8)
);

assert.equal(result.officialRulingsEnabled, false);

assert.deepEqual(
  build({
    ...evidence,
    records: records.map(r => ({
      ...r,
      defensiveTouchdowns: 999,
      specialTeamsTouchdowns: 999,
    })),
  }).players,
  result.players
);

assert.equal(
  build({...evidence, records: records.slice(1)}).status,
  "blocked"
);

assert.equal(
  build({
    ...evidence,
    records: [...records, records[0]],
  }).status,
  "blocked"
);

assert.equal(
  build({
    ...evidence,
    records: [
      {...records[0], sacks: -1},
      ...records.slice(1),
    ],
  }).status,
  "blocked"
);

assert.equal(
  build({
    ...evidence,
    retrievedAt: "2026-12-20T00:00:00Z",
  }).status,
  "blocked"
);

assert.equal(
  build(evidence, games.slice(1)).status,
  "blocked"
);

assert.equal(
  build(evidence, games, catalog.slice(1)).status,
  "blocked"
);

assert.equal(
  build(evidence, games, catalog, 2027).status,
  "blocked"
);

assert.equal(
  build(
    evidence,
    games,
    catalog.map((p, i) =>
      i === 0 ? {...p, id: "wrong"} : p
    )
  ).status,
  "blocked"
);

const primary = {
  players: [
    {
      id: "ARI", team: "ARI", position: "DEF",
      name: "Arizona", grade: null,
      injuryMultiplier: 1,
    },
    {
      id: "ATL", team: "ATL", position: "DEF",
      name: "Atlanta", grade: null,
      injuryMultiplier: null,
    },
    {
      id: "BAL", team: "BAL", position: "DEF",
      name: "Baltimore", grade: 0,
      injuryMultiplier: 0,
    },
    {
      id: "BUF", team: "OTHER", position: "DEF",
      name: "Buffalo", grade: null,
      injuryMultiplier: 1,
    },
    {
      id: "WR1", team: "ARI", position: "WR",
      name: "Receiver", grade: 77,
      injuryMultiplier: 1,
    },
  ].map(p => ({
    externalSourceCount: 0,
    valuationReason: "fixture",
    evidenceConfidence: "unavailable",
    ...p,
  })),
} as unknown as Parameters<typeof combineBltiValuations>[0];

const supplemental = {
  players: [],
} as unknown as Parameters<typeof combineBltiValuations>[1];

const combined = combineBltiValuations(
  primary,
  supplemental,
  undefined,
  result
);

const byId = new Map(
  combined.players.map(p => [p.id, p])
);

assert.equal(
  combined.defenseProvisionalResolvedCount,
  1
);

assert.equal(byId.get("ARI")?.grade, 8);

assert.equal(
  byId.get("ARI")?.valuationMethod,
  "provisional-defense-events"
);

assert.equal(byId.get("ATL")?.grade, null);
assert.equal(byId.get("BAL")?.grade, 0);
assert.equal(byId.get("BUF")?.grade, null);
assert.equal(byId.get("WR1")?.grade, 77);
assert.equal(combined.officialRulingsEnabled, false);

console.log(
  "PASS: provisional D/ST coverage, identity, freshness, scoring exclusions, grade cap and injury safeguards"
);
