
import assert from "node:assert/strict";

import {
  ACTIVE_MANAGERS,
  LEAGUE_START_YEAR,
} from "../lib/league-managers";

import {
  calculateAllTimeRecords,
} from "../lib/all-time-records";

import type {
  HistoricalGame,
} from "../lib/lifetime-records";

import {
  fingerprintCareerRecords,
  type CareerRecordPayload,
} from "../lib/career-record-snapshot";

import {
  readCareerRecordDatabase,
} from "../lib/career-record-database-reader";

import type {
  HistoricalRecordPermissions,
} from "../lib/historical-record-authorization";

async function main() {

  const permissions: HistoricalRecordPermissions = {
    personalRetrieval: true,
    historicalRetention: true,
    calculatedStatisticsRetention: true,
    automaticImport: true,
    leaguePublication: true,
  };

  const games: HistoricalGame[] = [];

  for (
    let i = 0;
    i < ACTIVE_MANAGERS.length;
    i += 2
  ) {

    const a = ACTIVE_MANAGERS[i];
    const b = ACTIVE_MANAGERS[i + 1];

    games.push({

      season: LEAGUE_START_YEAR,
      week: 1,
      isPlayoffs: false,

      a: {
        managerId: a.id,
        teamName: `Fictional Team ${i + 1}`,
        points: 125,
      },

      b: {
        managerId: b.id,
        teamName: `Fictional Team ${i + 2}`,
        points: 100,
      },

      winnerManagerId: a.id,
    });
  }

  const records =
    calculateAllTimeRecords(games);

  const payload: CareerRecordPayload = {

    schemaVersion: 1,

    startSeason: LEAGUE_START_YEAR,

    throughSeason: LEAGUE_START_YEAR,

    seasonsVerified: 1,

    matchupsVerified: games.length,

    completedChampionships: 0,

    excludedConsolationMatchups: 0,

    coveragePercentage: 100,

    records,
  };

  // Fictional database response for testing only.

  const valid = {

    revision: 1,

    fingerprint:
      fingerprintCareerRecords(payload),

    source: "yahoo",

    status: "published",

    commissionerApproved: true,

    authorizationReference:
      "FICTIONAL-TEST-ONLY",

    verifiedAt:
      "2026-01-01T00:00:00Z",

    publishedAt:
      "2026-01-01T01:00:00Z",

    payload,
  };

  let calls = 0;

  const loader = async () => {
    calls++;
    return valid;
  };

  const permissionKeys = Object.keys(
    permissions
  ) as (keyof HistoricalRecordPermissions)[];

  for (const key of permissionKeys) {

    const blocked =
      await readCareerRecordDatabase(
        {
          ...permissions,
          [key]: false,
        },
        loader
      );

    assert.equal(
      blocked.status,
      "authorization-required"
    );

    assert.equal(blocked.snapshot, null);
    assert.equal(blocked.databaseReads, 0);
    assert.equal(blocked.databaseWrites, 0);
  }

  assert.equal(calls, 0);

  console.log(
    "PASS: Authorization enforced before database access"
  );

  const missingLoader =
    await readCareerRecordDatabase(
      permissions
    );

  assert.equal(
    missingLoader.status,
    "awaiting-data"
  );

  assert.equal(
    missingLoader.databaseReads,
    0
  );

  const empty =
    await readCareerRecordDatabase(
      permissions,
      async () => null
    );

  assert.equal(empty.status, "awaiting-data");
  assert.equal(empty.snapshot, null);
  assert.equal(empty.databaseReads, 1);

  console.log(
    "PASS: Missing and unpublished records handled safely"
  );

  const result =
    await readCareerRecordDatabase(
      permissions,
      loader
    );

  assert.equal(result.status, "verified");

  assert.ok(result.snapshot);

  assert.equal(
    result.snapshot.publicationAuthorized,
    true
  );

  assert.deepEqual(
    result.snapshot.records,
    records
  );

  assert.equal(result.databaseReads, 1);
  assert.equal(result.databaseWrites, 0);

  assert.equal(calls, 1);

  assert.equal(
    "authorizationReference" in result.snapshot,
    false
  );

  console.log(
    "PASS: Verified database snapshot adapted successfully"
  );

  const invalidResponses: unknown[] = [

    undefined,

    [],

    "invalid",

    {},

    {
      ...valid,
      revision: 0,
    },

    {
      ...valid,
      revision: 1.5,
    },

    {
      ...valid,
      source: "synthetic",
    },

    {
      ...valid,
      status: "draft",
    },

    {
      ...valid,
      status: "superseded",
    },

    {
      ...valid,
      commissionerApproved: false,
    },

    {
      ...valid,
      authorizationReference: "",
    },

    {
      ...valid,
      verifiedAt: "invalid",
    },

    {
      ...valid,
      publishedAt: null,
    },

    {
      ...valid,
      publishedAt: "2025-01-01T00:00:00Z",
    },

    {
      ...valid,
      fingerprint: "0".repeat(64),
    },

    {
      ...valid,
      payload: null,
    },

    {
      ...valid,
      payload: {
        ...payload,
        coveragePercentage: 99,
      },
    },

    {
      ...valid,
      payload: {
        ...payload,
        records: null,
      },
    },
  ];

  for (const response of invalidResponses) {

    const rejected =
      await readCareerRecordDatabase(
        permissions,
        async () => response
      );

    assert.equal(
      rejected.status,
      "needs-review"
    );

    assert.equal(rejected.snapshot, null);

    assert.ok(rejected.issues.length > 0);

    assert.equal(rejected.databaseWrites, 0);
  }

  console.log(
    "PASS: Corrupted database responses rejected"
  );

  const failure =
    await readCareerRecordDatabase(
      permissions,
      async () => {
        throw new Error("Fictional database failure");
      }
    );

  assert.equal(failure.status, "needs-review");
  assert.equal(failure.snapshot, null);

  console.log(
    "PASS: Database failures handled safely"
  );

  console.log(
    "CAREER RECORD DATABASE READER TESTS PASSED"
  );

  console.log("Live Yahoo requests: 0");

  console.log("Production database reads: 0");

  console.log("Production database writes: 0");
}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;
});
