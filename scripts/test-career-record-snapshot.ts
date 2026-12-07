
import assert from "node:assert/strict";

import {
  CAREER_RECORD_POLICY,
  prepareCareerRecordSnapshot,
  fingerprintCareerRecords,
} from "../lib/career-record-snapshot";

import type {
  HistoricalStorageReviewInput,
} from "../lib/historical-storage-eligibility";

import type {
  HistoricalReconciliationResult,
} from "../lib/historical-reconciliation-coordinator";

// Fictional contract fixture.
// Not official league statistics.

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

      matchupsVerified: 500,

      completedChampionships: 6,

      excludedConsolationMatchups: 24,
    },

    records: {

      fictionalFixture: {

        wins: 50,

        losses: 30,

        ties: 0,
      },
    },

    readyForPublication: false,
  },

} as unknown as
  HistoricalReconciliationResult;

const input:
  HistoricalStorageReviewInput = {

  throughSeason: 2026,

  permissions: {

    personalRetrieval: true,

    historicalRetention: true,

    calculatedStatisticsRetention: true,

    automaticImport: true,
  },

  // Simulated provenance for
  // contract testing only.

  provenance: "verified-yahoo",

  reconciliation,
};

assert.equal(
  CAREER_RECORD_POLICY.productionWritesEnabled,
  false
);

assert.equal(
  CAREER_RECORD_POLICY.automaticPublicationEnabled,
  false
);

console.log(
  "PASS: Production writes and publication remain disabled"
);

const unauthorized =
  prepareCareerRecordSnapshot({

    ...input,

    permissions: {

      ...input.permissions,

      calculatedStatisticsRetention: false,
    },
  });

assert.equal(
  unauthorized.status,
  "authorization-required"
);

assert.equal(
  unauthorized.payload,
  null
);

console.log(
  "PASS: Calculated statistics retention authorization enforced"
);

const synthetic =
  prepareCareerRecordSnapshot({

    ...input,

    provenance: "synthetic",
  });

assert.equal(
  synthetic.status,
  "source-unverified"
);

assert.equal(
  synthetic.payload,
  null
);

console.log(
  "PASS: Synthetic provenance cannot qualify for production preparation"
);

const prepared =
  prepareCareerRecordSnapshot(input);

assert.equal(
  prepared.prepared,
  true
);

assert.ok(
  prepared.payload
);

assert.ok(
  prepared.fingerprint
);

assert.equal(
  prepared.payload.startSeason,
  2020
);

assert.equal(
  prepared.payload.throughSeason,
  2026
);

assert.equal(
  prepared.payload.seasonsVerified,
  7
);

assert.equal(
  prepared.payload.completedChampionships,
  6
);

assert.equal(
  prepared.payload.coveragePercentage,
  100
);

assert.equal(
  prepared.databaseWrites,
  0
);

assert.equal(
  prepared.publicationAuthorized,
  false
);

console.log(
  "PASS: Seven-season snapshot contract prepared"
);

const repeated =
  prepareCareerRecordSnapshot(input);

assert.equal(
  repeated.fingerprint,
  prepared.fingerprint
);

console.log(
  "PASS: Identical snapshots produce identical fingerprints"
);

const changed = {

  ...prepared.payload,

  matchupsVerified:
    prepared.payload.matchupsVerified + 5,
};

assert.notEqual(

  fingerprintCareerRecords(changed),

  prepared.fingerprint
);

console.log(
  "PASS: Changed statistics produce a new fingerprint"
);

const reordered =
  Object.fromEntries(

    Object.entries(
      prepared.payload
    ).reverse()

  ) as typeof prepared.payload;

assert.equal(

  fingerprintCareerRecords(reordered),

  prepared.fingerprint
);

console.log(
  "PASS: Object key order does not change fingerprints"
);

const incomplete =
  prepareCareerRecordSnapshot({

    ...input,

    reconciliation: {

      ...reconciliation,

      seasonsPrepared: 6,
    },
  });

assert.equal(
  incomplete.prepared,
  false
);

assert.equal(
  incomplete.payload,
  null
);

console.log(
  "PASS: Incomplete historical coverage rejected"
);

const emptyRecords =
  prepareCareerRecordSnapshot({

    ...input,

    reconciliation: {

      ...reconciliation,

      processing: {

        ...reconciliation.processing!,

        records: {} as NonNullable<
          NonNullable<
            HistoricalReconciliationResult[
              "processing"
            ]
          >["records"]
        >,
      },
    },
  });

assert.equal(
  emptyRecords.prepared,
  false
);

assert.equal(
  emptyRecords.payload,
  null
);

console.log(
  "PASS: Empty career records rejected"
);

console.log(
  "CAREER RECORD SNAPSHOT TESTS PASSED"
);

console.log("Live Yahoo requests: 0");
console.log("Database writes: 0");
console.log("Published snapshots: 0");
