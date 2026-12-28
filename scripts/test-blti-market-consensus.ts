import assert from "node:assert/strict";

import {
  medianBltiNumber,
  buildQualifiedBltiMarketConsensus,
  buildMarketQualificationStatus,
  type BltiQualifiedMarketEvidence,
} from "../lib/blti-market-consensus";

const now = Date.parse("2026-12-28T19:00:00Z");

const fresh = new Date(
  now - 3600000
).toISOString();

function fixture(
  source: string,
  value: number
): BltiQualifiedMarketEvidence {
  return {
    source,
    independenceGroup: source,
    playerId: "test-player",
    season: 2026,
    rank: 10,
    playerPoolSize: 100,
    capturedAt: fresh,
    underlyingAsOf: fresh,
    identityVerified: true,
    sourceAuthorized: true,
    scoringCompatible: true,
    format: "redraft",
    leagueSize: 10,
    receptionPoints: 1,
    passingTouchdownPoints: 6,
    quarterbacks: 1,
    tightEndPremium: 0,
    normalizedValue: value,
    marketDerived: true,
    independenceVerified: true,
    normalizationVerified: true,
    attributionVerified: true,
  };
}

const a = fixture("synthetic-a", 20);
const b = fixture("synthetic-b", 60);
const c = fixture("synthetic-c", 100);

function calculate(
  rows: BltiQualifiedMarketEvidence[]
) {
  return buildQualifiedBltiMarketConsensus(
    "test-player", 2026, rows, now
  );
}

assert.equal(medianBltiNumber([20, 60, 100]), 60);

assert.equal(
  calculate([a, b, c]).medianMarketGrade,
  60
);

assert.equal(
  calculate([c, a, b]).medianMarketGrade,
  60
);

assert.equal(
  calculate([
    a, b, c, fixture("synthetic-d", 80)
  ]).medianMarketGrade,
  70
);

assert.equal(
  calculate([
    fixture("zero", 0), b, c
  ]).medianMarketGrade,
  60
);

console.log("PASS: Median aggregation");

for (const rows of [[], [a], [a, b]]) {
  assert.equal(
    calculate(rows).medianMarketGrade,
    null
  );
}

console.log("PASS: Insufficient-source fallback");

const invalid: Partial<BltiQualifiedMarketEvidence>[] = [
  { leagueSize: 12 },
  { quarterbacks: 2 },
  { receptionPoints: 0.5 },
  { passingTouchdownPoints: 4 },
  { tightEndPremium: 0.5 },
  { season: 2025 },
  { normalizedValue: -1 },
  { normalizedValue: 101 },
  { normalizedValue: NaN },
  { normalizedValue: Infinity },
  { rank: 0 },
  { rank: 101 },
  { playerPoolSize: 1 },
  { underlyingAsOf: "invalid" },
  { capturedAt: "invalid" },
  {
    underlyingAsOf: new Date(
      now - 49 * 3600000
    ).toISOString(),
  },
  {
    capturedAt: new Date(
      now - 49 * 3600000
    ).toISOString(),
  },
  {
    underlyingAsOf: new Date(
      now + 1000
    ).toISOString(),
  },
  { marketDerived: false },
  { independenceVerified: false },
  { normalizationVerified: false },
  { attributionVerified: false },
  { sourceAuthorized: false },
  { identityVerified: false },
  { scoringCompatible: false },
  { independenceGroup: "" },
];

for (const override of invalid) {
  assert.equal(
    calculate([
      a, b, { ...c, ...override }
    ]).medianMarketGrade,
    null
  );
}

console.log("PASS: Strict qualification gates");

assert.equal(
  calculate([
    a, b, { ...c, source: "SYNTHETIC-A" }
  ]).medianMarketGrade,
  null
);

assert.equal(
  calculate([
    a, b, {
      ...c,
      independenceGroup: a.independenceGroup
    }
  ]).medianMarketGrade,
  null
);

assert.equal(
  calculate([
    a, b, { ...c, playerId: "different-player" }
  ]).medianMarketGrade,
  null
);

console.log("PASS: Duplicate and independence gates");

assert.equal(
  calculate([
    a, b, {
      ...c,
      source: "AutoDrafters",
      marketDerived: false
    }
  ]).medianMarketGrade,
  null
);

assert.equal(
  calculate([
    a, b, {
      ...c,
      source: "TheTradeCalc",
      leagueSize: 12
    }
  ]).medianMarketGrade,
  null
);

console.log("PASS: Supplemental and model exclusion");

for (const available of [true, false]) {
  const status = buildMarketQualificationStatus(
    available, available
  );

  assert.equal(status.qualifiedProviderCount, 0);
  assert.equal(status.qualifiedThreeSourceMatches, 0);
  assert.equal(status.medianAggregationActive, false);
  assert.equal(status.experimentalFallbackEnabled, true);
  assert.equal(status.officialRulingsEnabled, false);
}

assert.equal(
  calculate([a, b, c]).usedInGrade,
  false
);

assert.equal(
  calculate([a, b, c]).officialRulingsEnabled,
  false
);

console.log("PASS: Official activation safeguards");
console.log("ALL BLTI 4.4 REGRESSION TESTS PASSED");
