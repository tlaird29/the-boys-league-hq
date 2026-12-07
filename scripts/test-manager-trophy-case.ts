
import assert from "node:assert/strict";

import {
  buildManagerTrophyCase,
  type ManagerTrophy,
} from "../lib/manager-trophy-case";

const managerId = "tyler-laird";

const fixtures: ManagerTrophy[] = [
  {
    managerId,
    awardId: "championship",
    title: "Fictional Championship",
    category: "championship",
    season: 2020,
    verified: true,
  },
  {
    managerId,
    awardId: "annual-goat",
    title: "Fictional GOAT of the Year",
    category: "annual",
    season: 2023,
    verified: true,
  },
  {
    managerId,
    awardId: "weekly-goat",
    title: "Fictional GOAT of the Week",
    category: "weekly",
    season: 2025,
    week: 1,
    verified: true,
  },
  {
    managerId,
    awardId: "weekly-goat",
    title: "Fictional GOAT of the Week",
    category: "weekly",
    season: 2025,
    week: 2,
    verified: true,
  },
  {
    managerId,
    awardId: "weekly-bum",
    title: "Fictional BUM of the Week",
    category: "weekly",
    season: 2025,
    week: 3,
    verified: true,
  },
  {
    managerId,
    awardId: "manager-superlative",
    title: "Fictional Manager Superlative",
    category: "superlative",
    season: 2026,
    verified: true,
  },
];

const complete = buildManagerTrophyCase(
  managerId,
  fixtures,
  true
);

assert.equal(complete.available, true);
assert.equal(complete.total, 6);
assert.equal(complete.championships, 1);
assert.equal(complete.annualAwards, 1);
assert.equal(complete.weeklyAwards, 3);
assert.equal(complete.superlatives, 1);

console.log(
  "PASS: Lifetime award category totals"
);

assert.equal(
  complete.trophies[0].season,
  2026
);

assert.equal(
  complete.trophies[1].week,
  3
);

console.log(
  "PASS: Chronological trophy history"
);

const duplicates = buildManagerTrophyCase(
  managerId,
  [...fixtures, ...fixtures],
  true
);

assert.equal(duplicates.total, 6);

console.log(
  "PASS: Duplicate award protection"
);

const otherManager: ManagerTrophy = {
  ...fixtures[0],
  managerId: "caleb-burnham",
};

const unverified: ManagerTrophy = {
  ...fixtures[0],
  season: 2024,
  verified: false,
};

const filtered = buildManagerTrophyCase(
  managerId,
  [
    ...fixtures,
    otherManager,
    unverified,
  ],
  true
);

assert.equal(filtered.total, 6);

console.log(
  "PASS: Manager attribution and verification"
);

const unauthorized = buildManagerTrophyCase(
  managerId,
  fixtures,
  false
);

assert.equal(unauthorized.available, false);
assert.equal(unauthorized.total, null);
assert.equal(unauthorized.trophies.length, 0);

console.log(
  "PASS: Publication authorization protection"
);

const unknownManager = buildManagerTrophyCase(
  "unknown-manager",
  fixtures,
  true
);

assert.equal(
  unknownManager.available,
  false
);

console.log(
  "PASS: Unknown manager protection"
);

const invalidWeek = buildManagerTrophyCase(
  managerId,
  [
    {
      ...fixtures[2],
      week: 0,
    },
  ],
  true
);

assert.equal(
  invalidWeek.available,
  false
);

console.log(
  "PASS: Invalid weekly award protection"
);

const conflicting = buildManagerTrophyCase(
  managerId,
  [
    fixtures[0],
    {
      ...fixtures[0],
      title: "Conflicting Award",
    },
  ],
  true
);

assert.equal(conflicting.available, false);

console.log(
  "PASS: Conflicting award protection"
);

const empty = buildManagerTrophyCase(
  managerId,
  [],
  true
);

assert.equal(empty.available, true);
assert.equal(empty.total, 0);

console.log(
  "PASS: Verified empty collection"
);

console.log(
  "All lifetime Trophy Case tests passed."
);
