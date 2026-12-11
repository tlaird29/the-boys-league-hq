
import assert from "node:assert/strict";

import type {
  StandalonePlayer,
} from "../lib/blti-sleeper-player-source";

import {
  resolveBltiKickerIdentities,
} from "../lib/blti-kicker-identity";

function player(
  id: string,
  gsisId: string | null,
  position: "K" | "QB" = "K"
): StandalonePlayer {
  return {
    id,
    name: `Fixture ${id}`,
    team: "DAL",
    position,
    active: true,
    injuryStatus: null,
    status: "Active",
    depthChartOrder: 1,
    gsisId,
    yahooId: null,
    source: "sleeper",
  };
}

const catalog = [
  player("100", null),
  player("101", "00-0000101"),
  player("102", null),
  player("103", "00-0000103"),
  player("104", "00-0000104"),
  player("105", "00-0000104", "QB"),
];

const result =
  resolveBltiKickerIdentities(
    catalog,
    [
      {
        sleeperId: "100",
        gsisId: "00-0000100",
      },
      {
        sleeperId: "101",
        gsisId: "00-0000101",
      },
      {
        sleeperId: "102",
        gsisId: "00-0000102",
      },
      {
        sleeperId: "102",
        gsisId: "00-0000202",
      },
      {
        sleeperId: "103",
        gsisId: "00-0000303",
      },
    ]
  );

assert.equal(
  result.identities.get(
    "00-0000100"
  )?.id,
  "100"
);

assert.equal(
  result.identities.get(
    "00-0000101"
  )?.id,
  "101"
);

assert.equal(
  result.identities.has(
    "00-0000102"
  ),
  false
);

assert.equal(
  result.identities.has(
    "00-0000103"
  ),
  false
);

assert.equal(
  result.identities.has(
    "00-0000303"
  ),
  false
);

assert.equal(
  result.identities.has(
    "00-0000104"
  ),
  false
);

assert.equal(
  result.enrichedKickerCount,
  1
);

assert.equal(
  result.matchedKickerCount,
  2
);

assert.equal(
  result.officialRulingsEnabled,
  false
);

console.log(
  "PASS: Missing kicker IDs enriched."
);

console.log(
  "PASS: Existing exact IDs preserved."
);

console.log(
  "PASS: Conflicting mappings rejected."
);

console.log(
  "PASS: Ambiguous identities rejected."
);

console.log(
  "PASS: Cross-position collisions rejected."
);
