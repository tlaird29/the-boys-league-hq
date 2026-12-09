
import assert from "node:assert/strict";

import {
  getHistoricalLocalDate,
  getDailyHistoricalRefreshKey,
  getAwardApprovalRefreshKey,
  isHistoricalRefreshDue,
  HISTORICAL_REFRESH_SCHEDULE,
} from "../lib/historical-refresh-schedule";

import {
  executeHistoricalRefresh,
  type HistoricalExecutionStore,
} from "../lib/historical-refresh-execution";

import type {
  HistoricalRefreshInput,
  HistoricalRefreshDependencies,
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

const input: HistoricalRefreshInput = {

  permissions: authorized,

  authorizationReference:
    "fictional-authorization",

  commissionerId:
    "fictional-commissioner",

  lastCompletedSeason: 2020,
};

async function main() {

  const winter =
    new Date("2026-12-09T11:00:00Z");

  const summer =
    new Date("2026-07-08T10:00:00Z");

  assert.equal(
    getHistoricalLocalDate(winter).hour,
    4
  );

  assert.equal(
    getHistoricalLocalDate(summer).hour,
    4
  );

  assert.equal(
    isHistoricalRefreshDue(winter),
    true
  );

  assert.equal(
    isHistoricalRefreshDue(summer),
    true
  );

  assert.equal(
    isHistoricalRefreshDue(
      new Date("2026-12-09T10:59:00Z")
    ),
    false
  );

  console.log(
    "PASS: Boise local time and daylight saving"
  );

  assert.equal(
    getDailyHistoricalRefreshKey(winter),
    "historical-refresh:2026-12-09"
  );

  assert.equal(
    getDailyHistoricalRefreshKey(
      new Date("2026-12-09T20:00:00Z")
    ),
    getDailyHistoricalRefreshKey(winter)
  );

  console.log(
    "PASS: Stable daily execution key"
  );

  const fingerprint =
    "a".repeat(64);

  assert.notEqual(
    getAwardApprovalRefreshKey(
      2020, 1, fingerprint
    ),
    getAwardApprovalRefreshKey(
      2020, 2, fingerprint
    )
  );

  assert.throws(() =>
    getAwardApprovalRefreshKey(
      2020, 0, fingerprint
    )
  );

  console.log(
    "PASS: Award approval revision keys"
  );

  let claims = 0;

  let reads = 0;

  let finishes = 0;

  const claimedKeys =
    new Set<string>();

  const store: HistoricalExecutionStore = {

    claim: async key => {

      claims += 1;

      if (claimedKeys.has(key)) {

        return false;
      }

      claimedKeys.add(key);

      return true;
    },

    finish: async () => {

      finishes += 1;

      return true;
    },
  };

  const dependencies:
    HistoricalRefreshDependencies = {

      loadExisting: async () => {

        reads += 1;

        return {
          revision: 0,
          archive:
            emptyManagerTrophyArchive(),
        };
      },

      loadIncoming: async () => ({}),

      loadApprovals: async () => [],

      execute: async () => {

        throw new Error(
          "Unexpected publication."
        );
      },
    };

  const blocked =
    await executeHistoricalRefresh(
      {
        ...input,
        permissions: denied,
      },
      { type: "scheduled" },
      dependencies,
      store,
      winter
    );

  assert.equal(blocked.status, "blocked");

  assert.equal(claims, 0);

  assert.equal(reads, 0);

  console.log(
    "PASS: Unauthorized execution blocked"
  );

  const early =
    await executeHistoricalRefresh(
      input,
      { type: "scheduled" },
      dependencies,
      store,
      new Date("2026-12-09T10:00:00Z")
    );

  assert.equal(early.status, "not-due");

  assert.equal(claims, 0);

  console.log(
    "PASS: Early scheduled execution blocked"
  );

  const results =
    await Promise.all([

      executeHistoricalRefresh(
        input,
        { type: "scheduled" },
        dependencies,
        store,
        winter
      ),

      executeHistoricalRefresh(
        input,
        { type: "scheduled" },
        dependencies,
        store,
        winter
      ),
    ]);

  assert.deepEqual(
    results.map(
      result => result.status
    ).sort(),

    ["duplicate", "needs-review"]
  );

  assert.equal(reads, 1);

  assert.equal(finishes, 1);

  console.log(
    "PASS: Duplicate execution protection"
  );

  const approved =
    await executeHistoricalRefresh(
      input,
      {
        type: "award-approved",
        season: 2020,
        revision: 1,
        fingerprint,
      },
      dependencies,
      store,
      winter
    );

  assert.equal(
    approved.status,
    "needs-review"
  );

  assert.equal(reads, 2);

  assert.equal(finishes, 2);

  console.log(
    "PASS: Approval-triggered refresh"
  );

  const unconfigured =
    await executeHistoricalRefresh(
      input,
      { type: "scheduled" }
    );

  assert.equal(
    unconfigured.status,
    "failed"
  );

  assert.equal(
    HISTORICAL_REFRESH_SCHEDULE
      .productionEnabled,
    false
  );

  assert.equal(
    HISTORICAL_REFRESH_SCHEDULE
      .commissionerApprovalRequiredForRefresh,
    false
  );

  console.log(
    "PASS: Production activation remains disabled"
  );

  console.log(
    "All historical execution tests passed."
  );
}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;
});
