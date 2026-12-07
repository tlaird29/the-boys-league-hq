
import assert from "node:assert/strict";

import {
  validateHistoricalReconciliation,
} from "../lib/historical-reconciliation-validation";

import type {
  HistoricalReconciliationResult,
} from "../lib/historical-reconciliation-coordinator";

const blocked:
  HistoricalReconciliationResult = {

  status: "authorization-required",

  verified: false,

  sourceLoaded: false,

  seasonsPrepared: 0,

  issues: [
    "Authorization required.",
  ],

  processing: null,

  publicationAuthorized: false,
};

const blockedIssues =
  validateHistoricalReconciliation(
    blocked,
    2026
  );

assert.ok(
  blockedIssues.includes(
    "Historical reconciliation is not verified."
  )
);

assert.ok(
  blockedIssues.includes(
    "Historical source was not loaded."
  )
);

assert.ok(
  blockedIssues.includes(
    "Historical season coverage is incomplete."
  )
);

assert.ok(
  blockedIssues.includes(
    "Historical processing result is unavailable."
  )
);

console.log(
  "PASS: Unauthorized reconciliation rejected"
);

const incomplete:
  HistoricalReconciliationResult = {

  status: "needs-review",

  verified: false,

  sourceLoaded: true,

  seasonsPrepared: 6,

  issues: [
    "Missing season.",
  ],

  processing: null,

  publicationAuthorized: false,
};

const incompleteIssues =
  validateHistoricalReconciliation(
    incomplete,
    2026
  );

assert.ok(
  incompleteIssues.includes(
    "Historical season coverage is incomplete."
  )
);

console.log(
  "PASS: Six seasons cannot satisfy seven-season coverage"
);

const missingRecords:
  HistoricalReconciliationResult = {

  status: "verified",

  verified: true,

  sourceLoaded: true,

  seasonsPrepared: 7,

  issues: [],

  processing: null,

  publicationAuthorized: false,
};

assert.ok(
  validateHistoricalReconciliation(
    missingRecords,
    2026
  ).includes(
    "Historical processing result is unavailable."
  )
);

console.log(
  "PASS: Verified status alone is insufficient"
);

assert.deepEqual(
  validateHistoricalReconciliation(
    blocked,
    2019
  ),
  [
    "Invalid reconciliation target.",
  ]
);

assert.deepEqual(
  validateHistoricalReconciliation(
    blocked,
    2026.5
  ),
  [
    "Invalid reconciliation target.",
  ]
);

console.log(
  "PASS: Invalid target seasons rejected"
);

// Synthetic validation contract.
// This does not represent calculated
// league statistics.

const syntheticReports =
  Array.from(
    { length: 7 },

    (_, index) => ({
      season: 2020 + index,
      verified: true,
      stage: "verified",
      issues: [],
    })
  );

const syntheticResult = {

  status: "verified",

  verified: true,

  sourceLoaded: true,

  seasonsPrepared: 7,

  issues: [],

  publicationAuthorized: false,

  processing: {

    verified: true,

    seasonsPrepared: 7,

    issues: [],

    preparationReports:
      syntheticReports,

    pipeline: {
      verified: true,
    },

    records: {},

    readyForPublication: false,
  },

} as unknown as
  HistoricalReconciliationResult;

assert.deepEqual(
  validateHistoricalReconciliation(
    syntheticResult,
    2026
  ),
  []
);

console.log(
  "PASS: Complete synthetic verification contract"
);

const duplicate = {

  ...syntheticResult,

  processing: {

    ...syntheticResult.processing!,

    preparationReports: [
      ...syntheticReports.slice(0, 6),
      syntheticReports[0],
    ],
  },
};

const duplicateIssues =
  validateHistoricalReconciliation(
    duplicate,
    2026
  );

assert.ok(
  duplicateIssues.includes(
    "Duplicate report for 2020."
  )
);

assert.ok(
  duplicateIssues.includes(
    "Missing verified report for 2026."
  )
);

console.log(
  "PASS: Duplicate and missing seasons detected"
);

const unresolved = {

  ...syntheticResult,

  issues: [
    "Synthetic unresolved issue.",
  ],
};

assert.ok(
  validateHistoricalReconciliation(
    unresolved,
    2026
  ).includes(
    "Unresolved reconciliation issues remain."
  )
);

console.log(
  "PASS: Unresolved issues block validation"
);

console.log(
  "HISTORICAL RECONCILIATION VALIDATION PASSED"
);

console.log("Live Yahoo requests: 0");
console.log("Database writes: 0");
console.log("Published records: 0");
