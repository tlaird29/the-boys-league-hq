import assert from "node:assert/strict";
import { buildBltiMultiMarketEvidence } from "../lib/blti-multi-market-evidence";
import { buildExpandedValuationEvidence } from "../lib/blti-expanded-valuation-evidence";
import { buildSupplementalBltiValuations } from "../lib/blti-supplemental-valuations";
import { buildMarketQualificationStatus } from "../lib/blti-market-consensus";
import { calculateBltiInjuryAdjustment } from "../lib/blti-injury-valuation";
import { buildBltiFinalReadiness, checkBltiRefreshWindow } from "../lib/blti-final-readiness";
import type { BltiPerformanceEvidence } from "../lib/blti-performance-evidence";
import type { StandalonePlayer } from "../lib/blti-sleeper-player-source";
import type { StatsGuyMarketDataset } from "../lib/stats-guy-market-source";

const now = Date.parse("2026-12-31T12:00:00Z");
const stamp = new Date(now).toISOString();
const p: BltiPerformanceEvidence = {
  id: "p1", name: "Fixture", position: "WR", team: "BUF", gsisId: "00-1",
  season: 2026, throughWeek: 16, actualPointsPerGame: 14,
  identityVerified: true, catalogActive: true, projectedPointsPerGame: null,
  projectionsVerified: false, currentSeasonEligibilityVerified: false,
  participationVerified: false, officialRulingsEnabled: false,
};
const c: StandalonePlayer = {
  id: p.id, name: p.name, position: p.position, team: p.team,
  active: true, injuryStatus: null, status: "Active",
  depthChartOrder: null, gsisId: p.gsisId, yahooId: null, source: "sleeper",
};
const noMarket = buildBltiMultiMarketEvidence([p], null, null, now);
assert.equal(noMarket.players[0].preliminaryMarketEvidence, null);
assert.equal(noMarket.players[0].marketSourceCount, 0);
assert.equal(noMarket.independentMarketSources, 0);
assert.equal(noMarket.players[0].identityVerified, true);

const second = {
  asOf: stamp,
  players: [{ id: p.id, position: p.position, marketValue: 40, overallRank: 2 }],
} as unknown as StatsGuyMarketDataset;
const secondOnly = buildBltiMultiMarketEvidence([p], null, second, now);
assert.equal(secondOnly.players[0].marketSourceCount, 1);
assert.equal(secondOnly.players[0].marketIdentityVerified, false);
assert.equal(secondOnly.players[0].statsGuyIdentityVerified, true);
assert.equal(secondOnly.marketConsensusVerified, false);
assert.throws(() => buildBltiMultiMarketEvidence([p], null, {
  ...second, asOf: "2026-12-25T12:00:00Z",
}, now));

const expanded = buildExpandedValuationEvidence({
  performance: [p], catalog: [c], fantasyCalc: null, statsGuy: null,
  autoDrafters: null, forecasts: [{
    playerId: p.id, seasonAverage: 14, recentAverage: 14,
    recordedGames: 8, recentRecordedGames: 3,
  }],
});
assert.equal(expanded.players[0].estimatedPointsPerGame, 14);
assert.equal(expanded.players[0].autoDraftersValue, null);
assert.equal(expanded.externalValuationProviders, 0);
assert.equal(expanded.qualifiedThreeSourceMatches, 0);

const injuryContext = {
  season: 2026, throughWeek: 15, fantasyChampionshipWeek: 17,
  timelines: [],
};
const supplemental = buildSupplementalBltiValuations({
  catalog: [c], fantasyCalc: null, statsGuy: null, autoDrafters: null, injuryContext,
});
assert.equal(supplemental.players[0].grade, null);
assert.equal(supplemental.players[0].externalSourceCount, 0);
const qualification = buildMarketQualificationStatus(false, false, {
  fantasyCalcAvailable: false, autoDraftersAvailable: false,
});
assert.ok(qualification.providers.every(p => p.status === "unavailable"));
assert.equal(qualification.qualifiedProviderCount, 0);
assert.equal(qualification.officialRulingsEnabled, false);

const routine = { id: p.id, injuryStatus: "QUESTIONABLE", availability: "questionable" };
assert.equal(calculateBltiInjuryAdjustment(routine, injuryContext, now).multiplier, 1);
assert.equal(calculateBltiInjuryAdjustment({
  ...routine, injuryStatus: null, availability: "unknown",
}, injuryContext, now).multiplier, null);
assert.equal(calculateBltiInjuryAdjustment(routine, {
  ...injuryContext, timelines: [{
    playerId: p.id, season: 2026, status: "temporary",
    expectedReturnWeek: 17, source: "fixture", verifiedAt: stamp,
  }],
}, now).multiplier, 0.5);
assert.equal(calculateBltiInjuryAdjustment({
  ...routine, availability: "unavailable",
}, injuryContext, now).multiplier, null);

assert.equal(checkBltiRefreshWindow(2026, 16, 17, new Date(now)).ready, true);
assert.equal(checkBltiRefreshWindow(2026, 17, 17, new Date(now)).ready, false);
assert.equal(checkBltiRefreshWindow(2026, 18, 17, new Date("2027-04-01")).ready, false);
assert.equal(checkBltiRefreshWindow(2027, 1, 17, new Date("2027-09-15")).ready, true);

const players = Array.from({ length: 51 }, (_, i) => ({
  id: "fixture-" + i, name: "Fixture " + i, position: "WR",
  grade: i === 50 ? null : 20, injuryMultiplier: i === 50 ? null : 1,
  valuationReason: "Fixture evidence", officialRulingsEnabled: false,
}));
const snapshot = {
  status: "experimental", season: 2026, throughWeek: 16, calculatedAt: stamp,
  players, playerCount: 51, valuedPlayerCount: 50, officialRulingsEnabled: false,
  historicalCalibrationVerified: false, projectionsVerified: false,
  marketQualification: qualification,
  defenseEvidence: {
    teamCount: 32, recordCount: 448, missingCategories: [],
    pointsAllowedVerified: false, extraPointReturnsVerified: false,
    touchdownClassificationVerified: false,
  },
  kickerEvidence: { status: "experimental", eligiblePlayers: 32, identityCoveragePercent: 90 },
  automaticInjuryTimelineSourceVerified: false, fantasyChampionshipWeekVerified: false,
};
const audit = buildBltiFinalReadiness(snapshot, now);
assert.equal(audit.snapshotValid, true);
assert.equal(audit.ungradedPlayers, 1);
assert.equal(audit.gradedPlayers, 50);
assert.equal(audit.degradedProviderCoverage, true);
assert.equal(audit.defenseScoringComplete, false);
assert.equal(audit.officialRulingsEnabled, false);
assert.ok(audit.officialActivationBlockers.length > 0);
assert.equal(buildBltiFinalReadiness({
  ...snapshot, players: players.map((row, i) => i === 0 ? {...row, injuryMultiplier: null} : row),
}, now).snapshotValid, false);
assert.equal(buildBltiFinalReadiness({...snapshot, valuedPlayerCount: 51}, now).snapshotValid, false);
assert.equal(buildBltiFinalReadiness(snapshot, now + 49 * 3600000).snapshotValid, false);

console.log("PASS: BLTI 6.0 provider fallback, availability, season boundary and snapshot integrity");
