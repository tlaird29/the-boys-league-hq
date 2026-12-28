import assert from "node:assert/strict";

import {
  parseTheTradeCalc,
  buildTheTradeCalcEvidence,
} from "../lib/thetradecalc-market-source";

const now = Date.parse("2026-12-28T19:00:00Z");

const fixture = {
  mode: "redraft",
  generated: new Date(now).toISOString(),
  baseline: "1QB, 12 teams, PPR, no TE premium.",
  attribution: {
    required: true,
    text: "Values by TheTradeCalc",
    url: "https://thetradecalc.com",
  },
  values: Array.from(
    { length: 120 },
    (_, index) => ({
      id: `source-${index}`,
      name: `Player ${index}`,
      type: "player",
      position: "RB",
      team: "DET",
      value: 1000 - index,
    })
  ),
};

const dataset = parseTheTradeCalc(fixture, now);

assert.equal(dataset.players.length, 120);
assert.equal(dataset.independentMarketSource, false);
assert.equal(dataset.underlyingFreshnessVerified, false);

console.log("PASS: Redraft source validation");

assert.throws(() => parseTheTradeCalc({
  ...fixture,
  mode: "dynasty",
}, now));

assert.throws(() => parseTheTradeCalc({
  ...fixture,
  generated: new Date(
    now - 49 * 3600000
  ).toISOString(),
}, now));

assert.throws(() => parseTheTradeCalc({
  ...fixture,
  attribution: null,
}, now));

assert.throws(() => parseTheTradeCalc({
  ...fixture,
  values: [
    ...fixture.values,
    fixture.values[0],
  ],
}, now));

console.log("PASS: Stale, dynasty, attribution and duplicate rejection");

const catalog = [
  {
    id: "local-0",
    name: "Player 0",
    position: "RB",
    team: "DET",
    grade: 90,
  },
  {
    id: "local-1",
    name: "Player 1",
    position: "RB",
    team: "KC",
    grade: 70,
  },
  {
    id: "local-2",
    name: "Player 2",
    position: "WR",
    team: "DET",
    grade: 60,
  },
];

const evidence = buildTheTradeCalcEvidence(
  catalog,
  dataset,
  now
);

assert.equal(evidence.matchedPlayerCount, 1);
assert.equal(evidence.players[0].supplementalGrade, 100);
assert.equal(evidence.players[0].gradeDifference, -10);
assert.equal(catalog[0].grade, 90);
assert.equal(evidence.usedInGrade, false);
assert.equal(evidence.independentMarketSource, false);
assert.equal(evidence.officialRulingsEnabled, false);

console.log("PASS: Identity matching and unchanged BLTI grades");

const ambiguous = buildTheTradeCalcEvidence(
  [
    ...catalog,
    {
      ...catalog[0],
      id: "duplicate-local",
    },
  ],
  dataset,
  now
);

assert.equal(ambiguous.matchedPlayerCount, 0);

const ambiguousSource = parseTheTradeCalc({
  ...fixture,
  values: [
    ...fixture.values,
    {
      ...fixture.values[0],
      id: "different-source-id",
    },
  ],
}, now);

assert.equal(
  buildTheTradeCalcEvidence(
    catalog,
    ambiguousSource,
    now
  ).matchedPlayerCount,
  0
);

console.log("PASS: Ambiguous identities excluded");

assert.equal(
  buildTheTradeCalcEvidence(
    catalog,
    null,
    now
  ).matchedPlayerCount,
  0
);

assert.equal(
  buildTheTradeCalcEvidence(
    catalog,
    dataset,
    now + 49 * 3600000
  ).matchedPlayerCount,
  0
);

console.log("PASS: Unavailable and expired source fallback");
console.log("ALL BLTI 4.2 FIXTURES PASSED");
