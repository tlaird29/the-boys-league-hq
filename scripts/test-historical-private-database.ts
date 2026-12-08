
import assert from "node:assert/strict";

import {
  createHistoricalPrivateDatabase,
  historicalDatabaseAccessAllowed,
} from "../lib/historical-private-database";

import {
  createTrophyArchivePrivateTransport,
  createPrivateManagerTrophyLoader,
  TROPHY_ARCHIVE_QUERY,
} from "../lib/manager-trophy-private-transport";

import {
  CAREER_PUBLICATION_QUERY,
} from "../lib/career-record-private-transport";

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

async function main() {

  const queries: string[] = [];

  const archive =
    emptyManagerTrophyArchive();

  const fictionalPublication = {
    fictional: true,
  };

  const execute = async (
    statement: string
  ) => {

    queries.push(statement);

    if (
      statement === CAREER_PUBLICATION_QUERY
    ) {
      return {
        rows: [
          {
            publication: fictionalPublication,
          },
        ],
      };
    }

    if (
      statement === TROPHY_ARCHIVE_QUERY
    ) {
      return {
        rows: [
          {
            archive,
          },
        ],
      };
    }

    throw new Error(
      "Unexpected test query."
    );
  };

  assert.equal(
    historicalDatabaseAccessAllowed(denied),
    false
  );

  const blocked =
    createHistoricalPrivateDatabase(
      denied,
      execute
    );

  assert.equal(blocked.enabled, false);

  assert.equal(
    blocked.careerRecords,
    undefined
  );

  assert.equal(
    blocked.trophyArchive,
    undefined
  );

  assert.equal(queries.length, 0);

  console.log(
    "PASS: Unauthorized database access blocked"
  );

  const requiredPermissions = [
    "personalRetrieval",
    "historicalRetention",
    "calculatedStatisticsRetention",
    "leaguePublication",
    "automaticImport",
  ] as const;

  for (
    const permission of requiredPermissions
  ) {

    const partial = {
      ...authorized,
      [permission]: false,
    };

    assert.equal(
      historicalDatabaseAccessAllowed(
        partial
      ),
      false
    );

    assert.equal(
      createHistoricalPrivateDatabase(
        partial,
        execute
      ).enabled,
      false
    );
  }

  assert.equal(queries.length, 0);

  console.log(
    "PASS: Every required permission enforced"
  );

  const unconfigured =
    createHistoricalPrivateDatabase(
      authorized
    );

  assert.equal(
    unconfigured.enabled,
    false
  );

  console.log(
    "PASS: Missing database configuration protection"
  );

  const database =
    createHistoricalPrivateDatabase(
      authorized,
      execute
    );

  assert.equal(
    database.enabled,
    true
  );

  assert.equal(
    queries.length,
    0
  );

  assert.ok(database.careerRecords);

  assert.ok(database.trophyArchive);

  console.log(
    "PASS: Lazy database connection"
  );

  const publication =
    await database.careerRecords();

  assert.deepEqual(
    publication,
    fictionalPublication
  );

  assert.deepEqual(
    queries,
    [CAREER_PUBLICATION_QUERY]
  );

  console.log(
    "PASS: Private career record transport"
  );

  const trophies =
    await database.trophyArchive();

  assert.deepEqual(
    trophies,
    archive
  );

  assert.deepEqual(
    queries,
    [
      CAREER_PUBLICATION_QUERY,
      TROPHY_ARCHIVE_QUERY,
    ]
  );

  console.log(
    "PASS: Unified private Trophy Case transport"
  );

  const nullTransport =
    createTrophyArchivePrivateTransport(
      async () => ({
        rows: [
          {
            archive: null,
          },
        ],
      })
    );

  assert.equal(
    await nullTransport(),
    null
  );

  console.log(
    "PASS: Missing published archive handling"
  );

  const emptyTransport =
    createTrophyArchivePrivateTransport(
      async () => ({
        rows: [],
      })
    );

  await assert.rejects(
    emptyTransport
  );

  const duplicateTransport =
    createTrophyArchivePrivateTransport(
      async () => ({
        rows: [
          { archive },
          { archive },
        ],
      })
    );

  await assert.rejects(
    duplicateTransport
  );

  const malformedTransport =
    createTrophyArchivePrivateTransport(
      async () => ({
        rows: [
          {
            archive: undefined,
          },
        ],
      })
    );

  await assert.rejects(
    malformedTransport
  );

  console.log(
    "PASS: Invalid database response rejection"
  );

  let blockedCalls = 0;

  const blockedLoader =
    createPrivateManagerTrophyLoader(
      false,
      async () => {

        blockedCalls += 1;

        return {
          rows: [{ archive }],
        };
      }
    );

  await assert.rejects(
    blockedLoader
  );

  assert.equal(
    blockedCalls,
    0
  );

  console.log(
    "PASS: Unauthorized transport never executes"
  );

  const invalidArchiveLoader =
    createPrivateManagerTrophyLoader(
      true,
      async () => ({
        rows: [
          {
            archive: {
              weekly: null,
              annual: [],
              superlatives: [],
            },
          },
        ],
      })
    );

  await assert.rejects(
    invalidArchiveLoader
  );

  console.log(
    "PASS: Malformed archive rejected by reader"
  );

  const missingArchiveLoader =
    createPrivateManagerTrophyLoader(
      true,
      async () => ({
        rows: [
          {
            archive: null,
          },
        ],
      })
    );

  assert.deepEqual(
    await missingArchiveLoader(),
    emptyManagerTrophyArchive()
  );

  console.log(
    "PASS: Missing archive fallback"
  );

  const failedDatabase =
    createHistoricalPrivateDatabase(
      authorized,
      async () => {

        throw new Error(
          "Fictional database outage."
        );
      }
    );

  assert.ok(
    failedDatabase.careerRecords
  );

  assert.ok(
    failedDatabase.trophyArchive
  );

  await assert.rejects(
    failedDatabase.careerRecords
  );

  await assert.rejects(
    failedDatabase.trophyArchive
  );

  console.log(
    "PASS: Database outage protection"
  );

  console.log(
    "All historical private database tests passed."
  );
}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;
});
