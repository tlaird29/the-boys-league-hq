
import assert from "node:assert/strict";

import {
  evaluateHistoricalStorage,
  type HistoricalStorageReviewInput,
} from "../lib/historical-storage-eligibility";

import type {
  HistoricalReconciliationResult,
} from "../lib/historical-reconciliation-coordinator";

const reconciliation = {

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
      Array.from(
        { length: 7 },

        (_, index) => ({
          season: 2020 + index,
          verified: true,
          stage: "verified",
          issues: [],
        })
      ),

    pipeline: {
      verified: true,
      coveragePercentage: 100,
      seasonsVerified: 7,
      matchupsVerified: 100,
    },

    records: {},

    readyForPublication: false,
  },

} as unknown as
  HistoricalReconciliationResult;

// Synthetic contract only.
// No actual Yahoo data or credentials.

const input: HistoricalStorageReviewInput = {

  throughSeason: 2026,

  permissions: {
    personalRetrieval: true,
    historicalRetention: true,
    calculatedStatisticsRetention: true,
    automaticImport: true,
  },

  provenance: "synthetic",

  reconciliation,
};

for (
  const permission of [
    "personalRetrieval",
    "historicalRetention",
    "calculatedStatisticsRetention",
    "automaticImport",
  ] as const
) {

  const result =
    evaluateHistoricalStorage({

      ...input,

      permissions: {
        ...input.permissions,
        [permission]: false,
      },
    });

  assert.equal(
    result.eligible,
    false
  );

  assert.equal(
    result.status,
    "authorization-required"
  );

  assert.equal(
    result.publicationAuthorized,
    false
  );
}

console.log(
  "PASS: All required retention permissions enforced"
);

const synthetic =
  evaluateHistoricalStorage(input);

assert.equal(
  synthetic.eligible,
  false
);

assert.equal(
  synthetic.status,
  "source-unverified"
);

console.log(
  "PASS: Synthetic records cannot qualify for production storage"
);

const unverified =
  evaluateHistoricalStorage({

    ...input,

    provenance: "unverified",
  });

assert.equal(
  unverified.eligible,
  false
);

assert.equal(
  unverified.status,
  "source-unverified"
);

console.log(
  "PASS: Unverified sources rejected"
);

// Simulated trusted provenance tests
// the eligibility contract only.
// This is not real source verification.

const trustedContract:
  HistoricalStorageReviewInput = {

  ...input,

  provenance: "verified-yahoo",
};

const eligible =
  evaluateHistoricalStorage(
    trustedContract
  );

assert.equal(
  eligible.eligible,
  true
);

assert.equal(
  eligible.status,
  "eligible"
);

assert.equal(
  eligible.publicationAuthorized,
  false
);

console.log(
  "PASS: Eligible storage does not grant publication"
);

const missingSeason =
  evaluateHistoricalStorage({

    ...trustedContract,

    reconciliation: {

      ...reconciliation,

      seasonsPrepared: 6,
    },
  });

assert.equal(
  missingSeason.eligible,
  false
);

assert.equal(
  missingSeason.status,
  "needs-review"
);

console.log(
  "PASS: Incomplete historical coverage rejected"
);

const missingRecords =
  evaluateHistoricalStorage({

    ...trustedContract,

    reconciliation: {

      ...reconciliation,

      processing: null,
    },
  });

assert.equal(
  missingRecords.eligible,
  false
);

console.log(
  "PASS: Missing processing results rejected"
);

const unresolved =
  evaluateHistoricalStorage({

    ...trustedContract,

    reconciliation: {

      ...reconciliation,

      issues: [
        "Synthetic reconciliation error.",
      ],
    },
  });

assert.equal(
  unresolved.eligible,
  false
);

console.log(
  "PASS: Unresolved reconciliation errors block eligibility"
);

console.log(
  "HISTORICAL STORAGE ELIGIBILITY TESTS PASSED"
);

console.log("Live Yahoo requests: 0");
console.log("Production database writes: 0");
console.log("Published records: 0");
