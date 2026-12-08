
import assert from "node:assert/strict";

import {
  ACTIVE_MANAGERS,
} from "../lib/league-managers";

import {
  getManagerTrophyProfile,
} from "../lib/manager-trophy-profile-provider";

import {
  readManagerTrophyArchive,
  createVerifiedTrophyArchiveLoader,
} from "../lib/manager-trophy-archive-reader";

import {
  emptyManagerTrophyArchive,
} from "../lib/manager-trophy-refresh";

import type {
  LeagueHistoricalRecords,
} from "../lib/league-data-provider";

const manager = ACTIVE_MANAGERS[0];

const otherManager = ACTIVE_MANAGERS[1];

const records = {

  managerProfiles: [
    {
      managerId: manager.id,
      championships: {
        championships: 1,
        championshipSeasons: [2020],
      },
    },
    {
      managerId: otherManager.id,
      championships: {
        championships: 0,
        championshipSeasons: [],
      },
    },
  ],

  championshipHistory: {
    rafters: [
      {
        year: 2020,
        managerName: manager.name,
        teamName: "Fictional Championship Team",
      },
    ],
  },

} as unknown as LeagueHistoricalRecords;

async function main() {

  let calls = 0;

  const blocked =
    await readManagerTrophyArchive(
      false,
      async () => {

        calls += 1;

        return emptyManagerTrophyArchive();
      }
    );

  assert.equal(
    blocked.status,
    "authorization-required"
  );

  assert.equal(blocked.archive, null);

  assert.equal(calls, 0);

  console.log(
    "PASS: Unauthorized archive access blocked"
  );

  const missing =
    await readManagerTrophyArchive(true);

  assert.equal(
    missing.status,
    "awaiting-data"
  );

  assert.equal(missing.archive, null);

  const nullArchive =
    await readManagerTrophyArchive(
      true,
      async () => null
    );

  assert.equal(
    nullArchive.status,
    "awaiting-data"
  );

  console.log(
    "PASS: Missing archive protection"
  );

  const malformed =
    await readManagerTrophyArchive(
      true,
      async () => ({
        weekly: [],
        annual: null,
        superlatives: [],
      })
    );

  assert.equal(
    malformed.status,
    "needs-review"
  );

  assert.equal(malformed.archive, null);

  const invalidRevision =
    await readManagerTrophyArchive(
      true,
      async () => ({
        weekly: [
          {
            revision: -1,
            edition: {},
          },
        ],
        annual: [],
        superlatives: [],
      })
    );

  assert.equal(
    invalidRevision.status,
    "needs-review"
  );

  assert.equal(
    invalidRevision.archive,
    null
  );

  console.log(
    "PASS: Malformed archive rejection"
  );

  const failed =
    await readManagerTrophyArchive(
      true,
      async () => {
        throw new Error(
          "Fictional database failure"
        );
      }
    );

  assert.equal(
    failed.status,
    "needs-review"
  );

  console.log(
    "PASS: Archive database failure protection"
  );

  const empty =
    await readManagerTrophyArchive(
      true,
      async () =>
        emptyManagerTrophyArchive()
    );

  assert.equal(
    empty.status,
    "verified"
  );

  assert.deepEqual(
    empty.archive,
    emptyManagerTrophyArchive()
  );

  console.log(
    "PASS: Empty archive structure verification"
  );

  const profile =
    await getManagerTrophyProfile({

      records,

      managerId: manager.id,

      lastCompletedSeason: 2020,

      publicationAuthorized: true,

      loadArchive:
        createVerifiedTrophyArchiveLoader(
          true,
          async () =>
            emptyManagerTrophyArchive()
        ),
    });

  assert.equal(
    profile.championships.total,
    1
  );

  assert.equal(
    profile.championships.trophies[0]
      .teamName,
    "Fictional Championship Team"
  );

  assert.equal(
    profile.weekly.total,
    null
  );

  assert.equal(
    profile.annual.total,
    null
  );

  assert.equal(
    profile.superlatives.total,
    null
  );

  assert.equal(
    profile.complete,
    false
  );

  assert.equal(
    profile.total,
    null
  );

  console.log(
    "PASS: Verified championship profile integration"
  );

  const otherProfile =
    await getManagerTrophyProfile({

      records,

      managerId: otherManager.id,

      lastCompletedSeason: 2020,

      publicationAuthorized: true,
    });

  assert.equal(
    otherProfile.championships.total,
    0
  );

  assert.equal(
    otherProfile.trophies.length,
    0
  );

  console.log(
    "PASS: Individual manager attribution"
  );

  const unavailable =
    await getManagerTrophyProfile({

      records,

      managerId: manager.id,

      lastCompletedSeason: 2020,

      publicationAuthorized: false,

      loadArchive: async () => {

        calls += 1;

        return emptyManagerTrophyArchive();
      },
    });

  assert.equal(calls, 0);

  assert.equal(
    unavailable.championships.total,
    null
  );

  assert.equal(
    unavailable.trophies.length,
    0
  );

  console.log(
    "PASS: Unauthorized profile publication blocked"
  );

  const fallback =
    await getManagerTrophyProfile({

      records,

      managerId: manager.id,

      lastCompletedSeason: 2020,

      publicationAuthorized: true,

      loadArchive:
        createVerifiedTrophyArchiveLoader(
          true,
          async () => {
            throw new Error(
              "Fictional temporary failure"
            );
          }
        ),
    });

  assert.equal(
    fallback.championships.total,
    1
  );

  assert.equal(
    fallback.weekly.total,
    null
  );

  assert.equal(
    fallback.total,
    null
  );

  console.log(
    "PASS: Verified championship fallback"
  );

  const unknown =
    await getManagerTrophyProfile({

      records,

      managerId: "unknown-manager",

      lastCompletedSeason: 2020,

      publicationAuthorized: true,

      loadArchive: async () => {

        calls += 1;

        return emptyManagerTrophyArchive();
      },
    });

  assert.equal(calls, 0);

  assert.equal(
    unknown.trophies.length,
    0
  );

  assert.equal(
    unknown.complete,
    false
  );

  console.log(
    "PASS: Unknown manager protection"
  );

  console.log(
    "All Trophy Case profile integration tests passed."
  );
}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;
});
