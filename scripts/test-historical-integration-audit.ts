
import assert from "node:assert/strict";

import {
  auditHistoricalIntegration,
  type HistoricalAuditInput,
} from "../lib/historical-integration-audit";

// Synthetic evidence only.
// No actual Yahoo data is retrieved or published.

const complete: HistoricalAuditInput = {
  startSeason: 2020,
  targetSeason: 2026,
  throughSeason: 2026,

  permissions: {
    personalRetrieval: true,
    historicalRetention: true,
    leaguePublication: true,
  },

  source: "yahoo",
  status: "verified",
  verified: true,
  publicationAuthorized: true,

  seasonsVerified: 7,
  matchupsVerified: 450,
  completedChampionships: 6,
  coveragePercentage: 100,

  recordsAvailable: true,
};

const ready =
  auditHistoricalIntegration(complete);

assert.equal(ready.expectedSeasons, 7);

assert.equal(
  ready.expectedCompletedChampionships,
  6
);

assert.equal(ready.totalRequirements, 13);
assert.equal(ready.passedRequirements, 13);
assert.equal(ready.pendingRequirements.length, 0);
assert.equal(ready.readinessPercentage, 100);
assert.equal(ready.readyForPublication, true);
assert.equal(ready.status, "ready");

console.log("PASS: Complete seven-season audit");

const completedCurrentSeason =
  auditHistoricalIntegration({
    ...complete,
    completedChampionships: 7,
  });

assert.equal(
  completedCurrentSeason.readyForPublication,
  true
);

console.log("PASS: Completed current season");

const blockedCases: {
  label: string;
  input: HistoricalAuditInput;
  requirement: string;
}[] = [
  {
    label: "Retrieval unauthorized",
    input: {
      ...complete,
      permissions: {
        ...complete.permissions,
        personalRetrieval: false,
      },
    },
    requirement: "retrieval",
  },
  {
    label: "Retention unauthorized",
    input: {
      ...complete,
      permissions: {
        ...complete.permissions,
        historicalRetention: false,
      },
    },
    requirement: "retention",
  },
  {
    label: "Publication unauthorized",
    input: {
      ...complete,
      permissions: {
        ...complete.permissions,
        leaguePublication: false,
      },
    },
    requirement: "publication",
  },
  {
    label: "Untrusted source",
    input: {
      ...complete,
      source: "none",
    },
    requirement: "trusted-source",
  },
  {
    label: "Unverified pipeline",
    input: {
      ...complete,
      verified: false,
    },
    requirement: "verification",
  },
  {
    label: "Incomplete pipeline status",
    input: {
      ...complete,
      status: "needs-review",
    },
    requirement: "verification",
  },
  {
    label: "Missing current season",
    input: {
      ...complete,
      throughSeason: 2025,
    },
    requirement: "target-season",
  },
  {
    label: "Missing historical season",
    input: {
      ...complete,
      seasonsVerified: 6,
    },
    requirement: "season-count",
  },
  {
    label: "Unexpected historical season count",
    input: {
      ...complete,
      seasonsVerified: 8,
    },
    requirement: "season-count",
  },
  {
    label: "Missing matchups",
    input: {
      ...complete,
      matchupsVerified: 0,
    },
    requirement: "matchups",
  },
  {
    label: "Missing championship",
    input: {
      ...complete,
      completedChampionships: 5,
    },
    requirement: "championships",
  },
  {
    label: "Unexpected championship count",
    input: {
      ...complete,
      completedChampionships: 8,
    },
    requirement: "championships",
  },
  {
    label: "Incomplete coverage",
    input: {
      ...complete,
      coveragePercentage: 99,
    },
    requirement: "coverage",
  },
  {
    label: "Missing official records",
    input: {
      ...complete,
      recordsAvailable: false,
    },
    requirement: "records",
  },
  {
    label: "Missing snapshot approval",
    input: {
      ...complete,
      publicationAuthorized: false,
    },
    requirement: "approval",
  },
  {
    label: "Invalid season range",
    input: {
      ...complete,
      targetSeason: 2019,
    },
    requirement: "season-range",
  },
];

for (const scenario of blockedCases) {
  const audit =
    auditHistoricalIntegration(scenario.input);

  assert.equal(
    audit.readyForPublication,
    false,
    scenario.label
  );

  assert.equal(audit.status, "blocked");

  assert.ok(
    audit.pendingRequirements.some(
      item => item.id === scenario.requirement
    ),
    scenario.label
  );

  console.log("PASS: " + scenario.label);
}

const currentBlockedState =
  auditHistoricalIntegration({
    ...complete,

    throughSeason: null,

    permissions: {
      personalRetrieval: false,
      historicalRetention: false,
      leaguePublication: false,
    },

    source: "none",
    status: "authorization-required",
    verified: false,
    publicationAuthorized: false,

    seasonsVerified: 0,
    matchupsVerified: 0,
    completedChampionships: 0,
    coveragePercentage: 0,

    recordsAvailable: false,
  });

assert.equal(
  currentBlockedState.passedRequirements,
  1
);

assert.equal(
  currentBlockedState.pendingRequirements.length,
  12
);

assert.equal(
  currentBlockedState.readyForPublication,
  false
);

console.log("PASS: Current blocked production state");

console.log(
  "HISTORICAL INTEGRATION AUDIT TESTS PASSED"
);

console.log("Yahoo requests: 0");
console.log("Database writes: 0");
console.log("Emails sent: 0");
