
import assert from "node:assert/strict";

import {
  prepareHistoricalArchive,
  type HistoricalArchiveAdapterInput,
} from "../lib/historical-archive-adapter";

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
// Never a production archive source.

const input:
  HistoricalArchiveAdapterInput = {

  storageReview: {

    throughSeason: 2026,

    permissions: {
      personalRetrieval: true,
      historicalRetention: true,
      calculatedStatisticsRetention: true,
      automaticImport: true,
    },

    provenance: "verified-yahoo",

    reconciliation,
  },

  archiveInput: null,
};

const unauthorized =
  prepareHistoricalArchive({

    ...input,

    storageReview: {

      ...input.storageReview,

      permissions: {

        ...input.storageReview.permissions,

        historicalRetention: false,
      },
    },
  });

assert.equal(
  unauthorized.status,
  "authorization-required"
);

assert.equal(
  unauthorized.prepared,
  false
);

assert.equal(
  unauthorized.archive,
  null
);

assert.equal(
  unauthorized.databaseWrites,
  0
);

console.log(
  "PASS: Unauthorized archive preparation blocked"
);

const synthetic =
  prepareHistoricalArchive({

    ...input,

    storageReview: {

      ...input.storageReview,

      provenance: "synthetic",
    },
  });

assert.equal(
  synthetic.status,
  "source-unverified"
);

assert.equal(
  synthetic.archive,
  null
);

console.log(
  "PASS: Synthetic provenance rejected"
);

const missing =
  prepareHistoricalArchive(input);

assert.equal(
  missing.status,
  "needs-review"
);

assert.equal(
  missing.prepared,
  false
);

assert.equal(
  missing.archive,
  null
);

console.log(
  "PASS: Career records alone cannot create a season archive"
);

type ArchiveInput =
  NonNullable<
    HistoricalArchiveAdapterInput[
      "archiveInput"
    ]
  >;

function archiveFixture(
  season: number,
  finished: boolean,
  playerCoverageVerified = true,
  historicalCoverageVerified = true
): ArchiveInput {

  return {

    seasonInput: {

      season,

      games: [],

      finalSeason: {

        season,

        finished,

        standingsVerified: true,

        standings: [],
      },

      historicalCoverageVerified,

      regularSeasonEndWeek: 14,

      startWeek: 1,
    },

    performances: [],

    playerCoverageVerified,

    sourceAccessAuthorized: true,

    retentionAuthorized: true,

    authorizationEvidence:
      "SYNTHETIC_TEST_ONLY",
  };
}

const unfinished =
  prepareHistoricalArchive({

    ...input,

    archiveInput:
      archiveFixture(
        2026,
        false
      ),
  });

assert.equal(
  unfinished.status,
  "needs-review"
);

assert.ok(
  unfinished.issues.includes(
    "An unfinished season cannot be archived as complete."
  )
);

console.log(
  "PASS: Unfinished season archive rejected"
);

const future =
  prepareHistoricalArchive({

    ...input,

    archiveInput:
      archiveFixture(
        2027,
        true
      ),
  });

assert.equal(
  future.prepared,
  false
);

console.log(
  "PASS: Archive outside historical coverage rejected"
);

const missingPlayers =
  prepareHistoricalArchive({

    ...input,

    archiveInput:
      archiveFixture(
        2025,
        true,
        false
      ),
  });

assert.ok(
  missingPlayers.issues.includes(
    "Verified player performance coverage is required."
  )
);

console.log(
  "PASS: Missing player performance coverage rejected"
);

const missingGames =
  prepareHistoricalArchive({

    ...input,

    archiveInput:
      archiveFixture(
        2025,
        true,
        true,
        false
      ),
  });

assert.equal(
  missingGames.prepared,
  false
);

console.log(
  "PASS: Incomplete historical matchup evidence rejected"
);

const emptyArchive =
  prepareHistoricalArchive({

    ...input,

    archiveInput:
      archiveFixture(
        2025,
        true
      ),
  });

assert.equal(
  emptyArchive.prepared,
  false
);

assert.equal(
  emptyArchive.archive,
  null
);

assert.equal(
  emptyArchive.databaseWrites,
  0
);

assert.equal(
  emptyArchive.publicationAuthorized,
  false
);

console.log(
  "PASS: Existing archive preparation engine rejects empty evidence"
);

console.log(
  "HISTORICAL ARCHIVE ADAPTER TESTS PASSED"
);

console.log("Live Yahoo requests: 0");
console.log("Database writes: 0");
console.log("Published archives: 0");
