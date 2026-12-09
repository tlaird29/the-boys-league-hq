
import assert from "node:assert/strict";

import {
  publishManagerTrophyArchive,
  type TrophyPublicationInput,
  type TrophyPublicationExecutor,
} from "../lib/manager-trophy-publication";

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

const base: TrophyPublicationInput = {

  permissions: authorized,

  authorizationReference:
    "fictional-test-authorization",

  expectedRevision: 0,

  existing:
    emptyManagerTrophyArchive(),

  incoming: {},

  coverageVerified: true,

  annualAwardsApproved: true,
};

async function main() {

  let calls = 0;

  const execute:
    TrophyPublicationExecutor =
      async () => {

        calls += 1;

        throw new Error(
          "Unexpected publication attempt."
        );
      };

  const blocked =
    await publishManagerTrophyArchive(
      {
        ...base,
        permissions: denied,
      },
      execute
    );

  assert.equal(
    blocked.status,
    "blocked"
  );

  assert.equal(
    blocked.databaseWrites,
    0
  );

  assert.equal(calls, 0);

  console.log(
    "PASS: Unauthorized publication blocked"
  );

  for (
    const permission of [
      "personalRetrieval",
      "historicalRetention",
      "calculatedStatisticsRetention",
      "leaguePublication",
      "automaticImport",
    ] as const
  ) {

    const partial =
      await publishManagerTrophyArchive(
        {
          ...base,

          permissions: {

            ...authorized,

            [permission]: false,
          },
        },
        execute
      );

    assert.equal(
      partial.status,
      "blocked"
    );
  }

  assert.equal(calls, 0);

  console.log(
    "PASS: Required publication permissions"
  );

  const unapproved =
    await publishManagerTrophyArchive(
      {
        ...base,
        annualAwardsApproved: false,
      },
      execute
    );

  assert.equal(
    unapproved.status,
    "awaiting-approval"
  );

  assert.equal(calls, 0);

  console.log(
    "PASS: Annual award approval protection"
  );

  const unverified =
    await publishManagerTrophyArchive(
      {
        ...base,
        coverageVerified: false,
      },
      execute
    );

  assert.equal(
    unverified.status,
    "needs-review"
  );

  console.log(
    "PASS: Historical coverage protection"
  );

  const missingReference =
    await publishManagerTrophyArchive(
      {
        ...base,
        authorizationReference: " ",
      },
      execute
    );

  assert.equal(
    missingReference.status,
    "needs-review"
  );

  console.log(
    "PASS: Authorization evidence protection"
  );

  for (
    const revision of [
      -1,
      1.5,
      Infinity,
      NaN,
      Number.MAX_SAFE_INTEGER + 1,
    ]
  ) {

    const invalid =
      await publishManagerTrophyArchive(
        {
          ...base,
          expectedRevision: revision,
        },
        execute
      );

    assert.equal(
      invalid.status,
      "needs-review"
    );
  }

  console.log(
    "PASS: Invalid revision protection"
  );

  const empty =
    await publishManagerTrophyArchive(
      base,
      execute
    );

  assert.equal(
    empty.status,
    "needs-review"
  );

  assert.equal(
    empty.databaseWrites,
    0
  );

  console.log(
    "PASS: Empty archive publication blocked"
  );

  const malformed =
    await publishManagerTrophyArchive(
      {
        ...base,

        incoming: {

          weekly: [
            {
              revision: -1,
              edition: {},
            },
          ] as unknown as
            TrophyPublicationInput["existing"]["weekly"],
        },
      },
      execute
    );

  assert.ok(
    malformed.status === "needs-review" ||
    malformed.status === "failed"
  );

  assert.equal(
    malformed.databaseWrites,
    0
  );

  assert.equal(calls, 0);

  console.log(
    "PASS: Malformed archive publication blocked"
  );

  console.log(
    "All Trophy Case publication guard tests passed."
  );
}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;
});
