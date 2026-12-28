import assert from "node:assert/strict";

import {
  buildAutomaticInjuryIntelligence,
  summarizeDefenseIntelligence,
} from "../lib/blti-player-intelligence";

import {
  calculateBltiInjuryAdjustment,
  applyBltiInjuryAdjustment,
} from "../lib/blti-injury-valuation";

import type {
  StandalonePlayer,
} from "../lib/blti-sleeper-player-source";

const now = Date.parse("2026-12-28T19:00:00Z");
const fresh = new Date(now - 3600000).toISOString();

const player: StandalonePlayer = {
  id: "synthetic-rb",
  name: "Synthetic Running Back",
  team: "BUF",
  position: "RB",
  active: true,
  injuryStatus: null,
  status: "Active",
  depthChartOrder: 1,
  gsisId: null,
  yahooId: null,
  source: "sleeper",
};

const report = buildAutomaticInjuryIntelligence(
  [
    player,
    {
      ...player,
      id: "ir-player",
      injuryStatus: "IR",
    },
    {
      ...player,
      id: "questionable-player",
      injuryStatus: "Questionable",
    },
  ],
  fresh,
  now
);

assert.equal(report.automaticSourceConnected, true);
assert.equal(report.records.length, 3);
assert.equal(report.records[1].availability, "injured-reserve");
assert.equal(report.records[2].availability, "questionable");
assert.equal(report.automaticReturnDatesVerified, false);
assert.equal(report.automaticValuationAdjustmentEnabled, false);
assert.equal(report.officialRulingsEnabled, false);

console.log("PASS: Automatic injury designation evidence");

for (const timestamp of [
  "invalid",
  new Date(now - 49 * 3600000).toISOString(),
  new Date(now + 1000).toISOString(),
]) {
  const result = buildAutomaticInjuryIntelligence(
    [player], timestamp, now
  );

  assert.equal(result.automaticSourceConnected, false);
  assert.equal(result.records.length, 0);
}

assert.equal(
  buildAutomaticInjuryIntelligence(
    [player, player], fresh, now
  ).automaticSourceConnected,
  false
);

console.log("PASS: Injury freshness and identity safeguards");

const injured = {
  id: player.id,
  injuryStatus: "IR",
  availability: "unavailable",
};

const context = {
  season: 2026,
  throughWeek: 15,
  fantasyChampionshipWeek: 17,
  timelines: [],
};

assert.equal(
  calculateBltiInjuryAdjustment(
    injured, context, now
  ).multiplier,
  null
);

assert.equal(
  calculateBltiInjuryAdjustment(
    {
      ...injured,
      injuryStatus: "QUESTIONABLE",
      availability: "questionable",
    },
    context,
    now
  ).multiplier,
  1
);

const temporary = calculateBltiInjuryAdjustment(
  injured,
  {
    ...context,
    timelines: [{
      playerId: player.id,
      season: 2026,
      status: "temporary",
      expectedReturnWeek: 17,
      source: "synthetic-verified-fixture",
      verifiedAt: fresh,
    }],
  },
  now
);

assert.equal(temporary.multiplier, 0.5);
assert.equal(applyBltiInjuryAdjustment(80, 0.5), 40);

for (const status of [
  "season-ending",
  "indefinite-ir",
] as const) {
  const result = calculateBltiInjuryAdjustment(
    injured,
    {
      ...context,
      timelines: [{
        playerId: player.id,
        season: 2026,
        status,
        expectedReturnWeek: null,
        source: "synthetic-verified-fixture",
        verifiedAt: fresh,
      }],
    },
    now
  );

  assert.equal(result.multiplier, 0);
  assert.equal(result.officialRulingsEnabled, false);
}

console.log("PASS: Verified availability adjustments");

const defense = {
  team: "BUF",
  week: 15,
  statistics: {
    def_sacks: 4,
    def_interceptions: 2,
    fumble_recovery_opp: 0,
    def_tackles_for_loss: 6,
    def_tds: 1,
    special_teams_tds: 0,
    def_safeties: 0,
    def_punt_blocks: 0,
    def_pat_blocks: 0,
    def_fg_blocks: 0,
  },
};

const complete = summarizeDefenseIntelligence([defense]);

assert.equal(complete.allReportedCategoriesComplete, true);
assert.equal(complete.scoringComplete, false);
assert.equal(complete.valuationEnabled, false);
assert.equal(complete.officialRulingsEnabled, false);

const partial = summarizeDefenseIntelligence([
  {
    ...defense,
    statistics: { def_sacks: 0 },
  },
]);

assert.equal(partial.allReportedCategoriesComplete, false);
assert.equal(partial.coverage[0].coveragePercent, 100);
assert.equal(partial.coverage[1].coveragePercent, 0);

assert.equal(
  summarizeDefenseIntelligence([defense, defense])
    .duplicateTeamWeeks,
  true
);

assert.equal(
  summarizeDefenseIntelligence([])
    .allReportedCategoriesComplete,
  false
);

console.log("PASS: Defensive evidence coverage and safeguards");
console.log("ALL BLTI 4.5 REGRESSION TESTS PASSED");
