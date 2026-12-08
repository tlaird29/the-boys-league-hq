import assert from "node:assert/strict";

import {
  buildVerifiedAwardCoverage,
  type AwardSeasonCoverage,
} from "../lib/manager-trophy-case-coverage";

import type {
  ManagerTrophy,
} from "../lib/manager-trophy-case";

const award: ManagerTrophy = {
  managerId: "tyler-laird",
  awardId: "weekly-goat",
  title: "Fictional GOAT of the Week",
  category: "weekly",
  season: 2025,
  week: 4,
  verified: true,
};

const season2025: AwardSeasonCoverage = {
  season: 2025,
  complete: true,
  awards: [award],
};

const season2026: AwardSeasonCoverage = {
  season: 2026,
  complete: true,
  awards: [],
};

const complete = buildVerifiedAwardCoverage(
  [2025, 2026],
  [season2025, season2026],
  "weekly"
);

assert.equal(complete.collection.complete, true);
assert.equal(complete.collection.awards.length, 1);

console.log("PASS: Complete historical coverage");

const missing = buildVerifiedAwardCoverage(
  [2025, 2026],
  [season2025],
  "weekly"
);

assert.deepEqual(missing.missingSeasons, [2026]);
assert.equal(missing.collection.complete, false);
assert.equal(missing.collection.awards.length, 0);

console.log("PASS: Missing season protection");

const duplicate = buildVerifiedAwardCoverage(
  [2025],
  [season2025, season2025],
  "weekly"
);

assert.deepEqual(duplicate.duplicateSeasons, [2025]);
assert.equal(duplicate.collection.complete, false);

console.log("PASS: Duplicate season protection");

const incomplete = buildVerifiedAwardCoverage(
  [2025],
  [{ ...season2025, complete: false }],
  "weekly"
);

assert.deepEqual(incomplete.incompleteSeasons, [2025]);
assert.equal(incomplete.collection.complete, false);

console.log("PASS: Incomplete season protection");

const unverified = buildVerifiedAwardCoverage(
  [2025],
  [
    {
      ...season2025,
      awards: [{ ...award, verified: false }],
    },
  ],
  "weekly"
);

assert.deepEqual(unverified.invalidSeasons, [2025]);
assert.equal(unverified.collection.complete, false);
assert.equal(unverified.collection.awards.length, 0);

console.log("PASS: Unverified award protection");

const wrongSeason = buildVerifiedAwardCoverage(
  [2025],
  [
    {
      ...season2025,
      awards: [{ ...award, season: 2024 }],
    },
  ],
  "weekly"
);

assert.deepEqual(wrongSeason.invalidSeasons, [2025]);
assert.equal(wrongSeason.collection.complete, false);

console.log("PASS: Incorrect award season protection");

const wrongCategory = buildVerifiedAwardCoverage(
  [2025],
  [
    {
      ...season2025,
      awards: [{ ...award, category: "annual" }],
    },
  ],
  "weekly"
);

assert.deepEqual(wrongCategory.invalidSeasons, [2025]);
assert.equal(wrongCategory.collection.complete, false);

console.log("PASS: Incorrect award category protection");

const unexpected = buildVerifiedAwardCoverage(
  [2025],
  [season2025, season2026],
  "weekly"
);

assert.deepEqual(unexpected.unexpectedSeasons, [2026]);
assert.equal(unexpected.collection.complete, false);

console.log("PASS: Unexpected season protection");

const zeroAwards = buildVerifiedAwardCoverage(
  [2026],
  [season2026],
  "weekly"
);

assert.equal(zeroAwards.collection.complete, true);
assert.equal(zeroAwards.collection.awards.length, 0);

console.log("PASS: Verified zero-award season");

const empty = buildVerifiedAwardCoverage(
  [],
  [],
  "weekly"
);

assert.equal(empty.collection.complete, false);

console.log("PASS: Empty historical coverage protection");

const invalidYear = buildVerifiedAwardCoverage(
  [2019],
  [
    {
      season: 2019,
      complete: true,
      awards: [],
    },
  ],
  "weekly"
);

assert.equal(invalidYear.collection.complete, false);

console.log("PASS: Invalid league season protection");

console.log(
  "All historical Trophy Case coverage tests passed."
);
