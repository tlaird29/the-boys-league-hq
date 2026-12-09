
import assert from "node:assert/strict";

import {
  verifyHistoricalArchiveCoverage,
} from "../lib/historical-archive-coverage";

import {
  fingerprintAnnualAwardEdition,
  verifyHistoricalAwardApprovals,
} from "../lib/historical-award-approval-evidence";

import {
  runHistoricalRefresh,
  type HistoricalRefreshInput,
  type HistoricalRefreshDependencies,
} from "../lib/historical-refresh-coordinator";

import {
  emptyManagerTrophyArchive,
} from "../lib/manager-trophy-refresh";

import type {
  HistoricalPermissions,
} from "../lib/historical-access-policy";

const denied: HistoricalPermissions = {

  personalRetrieval: false,

  historicalRetention: false,

  calculatedStatisticsRetention: false,

  aiProcessing: false,

  leaguePublication: false,

  automaticImport: false,

  newsletterDelivery: false,

  documentaryProduction: false,

  commercialUse: false,
};

const authorized: HistoricalPermissions = {

  ...denied,

  personalRetrieval: true,

  historicalRetention: true,

  calculatedStatisticsRetention: true,

  leaguePublication: true,

  automaticImport: true,
};

const base: HistoricalRefreshInput = {

  permissions: authorized,

  authorizationReference:
    "fictional-authorization",

  lastCompletedSeason: 2020,

  commissionerId:
    "fictional-commissioner",
};

async function main() {

  let reads = 0;

  let approvalReads = 0;

  let writes = 0;

  const dependencies:
    HistoricalRefreshDependencies = {

      loadExisting: async () => {

        reads += 1;

        return {
          revision: 0,
          archive: emptyManagerTrophyArchive(),
        };
      },

      loadIncoming: async () => {

        reads += 1;

        return {};
      },

      loadApprovals: async () => {

        approvalReads += 1;

        return [];
      },

      execute: async () => {

        writes += 1;

        throw new Error(
          "Unexpected publication."
        );
      },
    };

  const blocked =
    await runHistoricalRefresh(
      {
        ...base,
        permissions: denied,
      },
      dependencies
    );

  assert.equal(
    blocked.status,
    "blocked"
  );

  assert.equal(reads, 0);

  assert.equal(approvalReads, 0);

  assert.equal(writes, 0);

  console.log(
    "PASS: Unauthorized refresh performs no operations"
  );

  const missingConfiguration =
    await runHistoricalRefresh(
      {
        ...base,
        authorizationReference: "",
      },
      dependencies
    );

  assert.equal(
    missingConfiguration.status,
    "needs-review"
  );

  assert.equal(reads, 0);

  console.log(
    "PASS: Authorization reference required"
  );

  const invalidSeason =
    await runHistoricalRefresh(
      {
        ...base,
        lastCompletedSeason: 2019,
      },
      dependencies
    );

  assert.equal(
    invalidSeason.status,
    "needs-review"
  );

  assert.equal(reads, 0);

  console.log(
    "PASS: Invalid season range rejected"
  );

  const unconfigured =
    await runHistoricalRefresh(base);

  assert.equal(
    unconfigured.status,
    "failed"
  );

  console.log(
    "PASS: Missing dependencies handled"
  );

  const incomplete =
    await runHistoricalRefresh(
      base,
      dependencies
    );

  assert.equal(
    incomplete.status,
    "needs-review"
  );

  assert.equal(reads, 2);

  assert.equal(approvalReads, 0);

  assert.equal(writes, 0);

  console.log(
    "PASS: Incomplete archive cannot publish"
  );

  const coverage =
    verifyHistoricalArchiveCoverage(
      emptyManagerTrophyArchive(),
      2020
    );

  assert.equal(
    coverage.complete,
    false
  );

  assert.deepEqual(
    coverage.expectedSeasons,
    [2020]
  );

  assert.equal(
    coverage.issues.length,
    3
  );

  console.log(
    "PASS: Every award category requires coverage"
  );

  const multipleSeasons =
    verifyHistoricalArchiveCoverage(
      emptyManagerTrophyArchive(),
      2022
    );

  assert.equal(
    multipleSeasons.issues.length,
    9
  );

  console.log(
    "PASS: Historical season coverage"
  );

  const first =
    fingerprintAnnualAwardEdition({
      season: 2020,
      title: "Fictional award",
    });

  const reordered =
    fingerprintAnnualAwardEdition({
      title: "Fictional award",
      season: 2020,
    });

  const changed =
    fingerprintAnnualAwardEdition({
      season: 2020,
      title: "Corrected fictional award",
    });

  assert.equal(first, reordered);

  assert.notEqual(first, changed);

  assert.equal(first.length, 64);

  console.log(
    "PASS: Stable award edition fingerprint"
  );

  const approvals =
    verifyHistoricalAwardApprovals(
      emptyManagerTrophyArchive(),
      [],
      "fictional-commissioner"
    );

  assert.equal(
    approvals.approved,
    false
  );

  console.log(
    "PASS: Missing award approval protection"
  );

  const outage =
    await runHistoricalRefresh(
      base,
      {
        ...dependencies,

        loadExisting: async () => {

          throw new Error(
            "Fictional database outage."
          );
        },
      }
    );

  assert.equal(
    outage.status,
    "failed"
  );

  assert.equal(writes, 0);

  console.log(
    "PASS: Failed retrieval cannot publish"
  );

  console.log(
    "All historical refresh guard tests passed."
  );
}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;
});
