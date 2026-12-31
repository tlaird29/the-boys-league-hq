import assert from "node:assert/strict";
import { buildBltiShortSampleGrades } from "../lib/blti-short-sample-grades";
import { combineBltiValuations } from "../lib/blti-combined-valuations";
import { applyLiveProprietaryGrades } from "../lib/blti-live-proprietary-grades";
import type { StandalonePlayer } from "../lib/blti-sleeper-player-source";

const stamp = "2026-12-30T19:00:00Z";

const c: StandalonePlayer = {
  id: "100",
  name: "Test Receiver",
  position: "WR",
  team: "BUF",
  active: true,
  injuryStatus: null,
  status: "Active",
  depthChartOrder: null,
  gsisId: "00-100",
  yahooId: null,
  source: "sleeper",
};

const p = {
  id: c.id,
  playerId: c.id,
  position: c.position,
  team: c.team,
  gsisId: c.gsisId,
  identityVerified: true,
  active: true,
  lastRecordedTeam: c.team,
  season: 2026,
  throughWeek: 16,
  seasonSettingsConfirmed: true,
  grade: null,
  projectionsVerified: false,
  recordedGames: 2,
  sampleSizeSufficient: false,
  issues: ["Limited performance sample."],
  latestRecordedWeek: 16,
  actualPointsPerGame: 14,
  seasonAverage: 14,
  recordedGameScores: [
    {week: 15, points: 12, provisional: true},
    {week: 16, points: 16, provisional: true},
  ],
};

const input = {
  profiles: [p],
  catalog: [c],
  performanceRetrievedAt: stamp,
  catalogRetrievedAt: stamp,
  season: 2026,
  throughWeek: 16,
  championshipWeek: 17,
  now: Date.parse(stamp),
};

const build = (
  overrides: Partial<
    Parameters<typeof buildBltiShortSampleGrades>[0]
  > = {}
) => buildBltiShortSampleGrades({...input, ...overrides});

const result = build();

assert.equal(result.status, "experimental");
assert.equal(result.players.length, 1);
assert.equal(result.players[0].grade, 11.7);
assert.equal(result.officialRulingsEnabled, false);

const reject = (overrides: Partial<typeof p>) =>
  assert.equal(
    build({profiles: [{...p, ...overrides}]}).players.length,
    0
  );

reject({recordedGames: 1});
reject({recordedGames: 3});
reject({identityVerified: false});
reject({gsisId: "incorrect"});
reject({lastRecordedTeam: "KC"});
reject({position: "TE"});
reject({latestRecordedWeek: 13});
reject({actualPointsPerGame: 99});

reject({
  recordedGameScores: [
    {week: 15, points: 12, provisional: true},
    {week: 15, points: 16, provisional: true},
  ],
});

reject({
  recordedGameScores: [
    {week: 12, points: 12, provisional: true},
    {week: 13, points: 16, provisional: true},
  ],
});

assert.equal(
  build({
    catalog: [{...c, injuryStatus: "IR"}],
  }).players.length,
  0
);

assert.equal(
  build({
    catalog: [{...c, active: false}],
  }).players.length,
  0
);

assert.equal(build({profiles: [p, p]}).status, "blocked");
assert.equal(build({season: 2027}).status, "blocked");
assert.equal(build({championshipWeek: 16}).status, "blocked");

assert.equal(
  build({
    performanceRetrievedAt: "2026-12-24T00:00:00Z",
  }).status,
  "blocked"
);

const high = build({
  profiles: [{
    ...p,
    actualPointsPerGame: 40,
    seasonAverage: 40,
    recordedGameScores: [
      {week: 15, points: 40, provisional: true},
      {week: 16, points: 40, provisional: true},
    ],
  }],
});

assert.equal(high.players[0].grade, 15);

const base = {
  id: c.id,
  name: c.name,
  team: c.team,
  position: c.position,
  grade: null,
  estimatedPointsPerGame: null,
  actualPointsPerGame: 14,
  injuryMultiplier: 1,
  availability: "active",
  externalSourceCount: 0,
  valuationReason: "fixture",
  evidenceConfidence: "unavailable",
};

const supplemental = {
  players: [],
} as unknown as Parameters<typeof combineBltiValuations>[1];

const merge = (overrides: Record<string, unknown> = {}) =>
  combineBltiValuations(
    {
      players: [{...base, ...overrides}],
    } as unknown as Parameters<typeof combineBltiValuations>[0],
    supplemental,
    undefined,
    undefined,
    result
  );

assert.equal(merge().players[0].grade, 11.7);
assert.equal(merge().shortSampleResolvedCount, 1);

assert.equal(
  merge().players[0].valuationMethod,
  "short-sample-performance"
);

assert.equal(merge().players[0].estimatedPointsPerGame, null);
assert.equal(merge().officialRulingsEnabled, false);
assert.equal(merge({grade: 77}).players[0].grade, 77);
assert.equal(merge({injuryMultiplier: null}).players[0].grade, null);
assert.equal(merge({grade: 0, injuryMultiplier: 0}).players[0].grade, 0);
assert.equal(merge({position: "TE"}).players[0].grade, null);
assert.equal(merge({estimatedPointsPerGame: 14}).players[0].grade, null);
assert.equal(merge({availability: "unavailable"}).players[0].grade, null);

console.log(
  "PASS: BLTI 5.0 short-sample valuation, identity, freshness, sample cap and injury safeguards"
);


/*
 * BLTI 5.1 — combined valuation integrity.
 */

const integrityBase = {
  ...base,
  injuryTimelineVerified: false,
  officialRulingsEnabled: false,
};

const integrityMerge = (
  primaryOverrides: Record<string, unknown> = {},
  supplementalOverrides: Record<string, unknown> = {}
) => combineBltiValuations(
  {
    players: [{
      ...integrityBase,
      ...primaryOverrides,
    }],
  } as unknown as Parameters<typeof combineBltiValuations>[0],
  {
    players: [{
      ...integrityBase,
      grade: 12,
      evidenceConfidence: "market-only",
      ...supplementalOverrides,
    }],
  } as unknown as Parameters<typeof combineBltiValuations>[1]
);

assert.equal(
  integrityMerge().players[0].grade,
  12
);

assert.equal(
  integrityMerge().supplementalResolvedCount,
  1
);

assert.equal(
  integrityMerge({
    injuryMultiplier: 0.5,
  }).players[0].grade,
  null
);

assert.equal(
  integrityMerge({
    injuryMultiplier: null,
  }).players[0].grade,
  null
);

assert.equal(
  integrityMerge({}, {
    team: "KC",
  }).players[0].grade,
  null
);

assert.equal(
  integrityMerge({}, {
    availability: "questionable",
  }).players[0].grade,
  null
);

assert.equal(
  integrityMerge({}, {
    injuryTimelineVerified: true,
  }).players[0].grade,
  null
);

assert.equal(
  integrityMerge(
    { injuryMultiplier: 0 },
    { injuryMultiplier: 0, grade: 0 }
  ).players[0].grade,
  null
);

assert.equal(
  integrityMerge(
    {
      injuryMultiplier: 0,
      injuryTimelineVerified: true,
    },
    {
      injuryMultiplier: 0,
      injuryTimelineVerified: true,
      grade: 0,
    }
  ).players[0].grade,
  0
);

assert.equal(
  integrityMerge({
    grade: 77,
  }).players[0].grade,
  77
);

assert.equal(
  integrityMerge({
    grade: 77,
    injuryMultiplier: Number.NaN,
  }).players[0].grade,
  null
);

assert.equal(
  integrityMerge({
    grade: 77,
    injuryMultiplier: 1.5,
  }).players[0].grade,
  null
);

assert.equal(
  integrityMerge().officialRulingsEnabled,
  false
);

const diagnosticResult = applyLiveProprietaryGrades({
  primary: {
    calculatedAt: stamp,
    players: [{
      ...integrityBase,
      grade: null,
      injuryMultiplier: null,
      valuationReason: "Verified return timeline unavailable.",
    }],
  } as unknown as Parameters<typeof applyLiveProprietaryGrades>[0]["primary"],
  evidence: {
    players: [],
  } as unknown as Parameters<typeof applyLiveProprietaryGrades>[0]["evidence"],
  season: 2026,
  throughWeek: 16,
  championshipWeek: 17,
  now: Date.parse(stamp),
});

assert.equal(
  diagnosticResult.players[0].grade,
  null
);

assert.equal(
  diagnosticResult.players[0].valuationReason,
  "Verified return timeline unavailable."
);

assert.equal(
  diagnosticResult.officialRulingsEnabled,
  false
);

console.log(
  "PASS: BLTI 5.1 supplemental identity and injury safeguards"
);

console.log(
  "PASS: BLTI 5.1 unresolved evidence diagnostics"
);
