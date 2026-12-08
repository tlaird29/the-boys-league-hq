
import assert from "node:assert/strict";

import {
  reconcileTrophyRevisions,
  isValidTrophyRevision,
  type TrophyEdition,
  type TrophyEditionRevision,
} from "../lib/manager-trophy-revision";

import {
  emptyManagerTrophyArchive,
  refreshManagerTrophyArchive,
  createTrophySourceInput,
} from "../lib/manager-trophy-refresh";

import {
  getManagerTrophyProfile,
} from "../lib/manager-trophy-profile-provider";

type FictionalEdition = TrophyEdition & {
  title: string;
};

function fixture(
  season: number,
  revision = 1,
  title = "Fictional Award"
): TrophyEditionRevision<FictionalEdition> {

  return {

    revision,

    edition: {
      season,
      title,
      seasonComplete: true,
      historicalCoverageVerified: true,
      publicationAuthorized: true,
    },
  };
}

const validate = (
  edition: FictionalEdition
) =>
  edition.title.trim().length > 0;

async function main() {

  const first = fixture(2020);

  const second = fixture(2021);

  const corrected = fixture(
    2020,
    2,
    "Corrected Fictional Award"
  );

  assert.equal(
    isValidTrophyRevision(first),
    true
  );

  const initial = reconcileTrophyRevisions(
    [],
    [first],
    true,
    validate
  );

  assert.equal(initial.status, "updated");

  assert.equal(initial.editions.length, 1);

  console.log(
    "PASS: Initial verified award edition"
  );

  const nextSeason = reconcileTrophyRevisions(
    initial.editions,
    [second],
    true,
    validate
  );

  assert.equal(
    nextSeason.status,
    "updated"
  );

  assert.equal(
    nextSeason.editions.length,
    2
  );

  assert.deepEqual(
    nextSeason.editions.map(
      entry => entry.edition.season
    ),
    [2020, 2021]
  );

  console.log(
    "PASS: Automatic season addition"
  );

  const duplicate = reconcileTrophyRevisions(
    nextSeason.editions,
    [second],
    true,
    validate
  );

  assert.equal(
    duplicate.status,
    "unchanged"
  );

  assert.equal(
    duplicate.editions.length,
    2
  );

  console.log(
    "PASS: Duplicate refresh prevention"
  );

  const correction = reconcileTrophyRevisions(
    nextSeason.editions,
    [corrected],
    true,
    validate
  );

  assert.equal(
    correction.status,
    "updated"
  );

  assert.equal(
    correction.editions.length,
    2
  );

  assert.equal(
    correction.editions[0].revision,
    2
  );

  assert.equal(
    correction.editions[0].edition.title,
    "Corrected Fictional Award"
  );

  console.log(
    "PASS: Verified statistical correction"
  );

  const outdated = reconcileTrophyRevisions(
    correction.editions,
    [first],
    true,
    validate
  );

  assert.equal(
    outdated.status,
    "rejected"
  );

  assert.equal(
    outdated.editions[0].revision,
    2
  );

  console.log(
    "PASS: Older revision protection"
  );

  const conflict = reconcileTrophyRevisions(
    correction.editions,
    [
      fixture(
        2020,
        2,
        "Conflicting Fictional Award"
      ),
    ],
    true,
    validate
  );

  assert.equal(
    conflict.status,
    "rejected"
  );

  console.log(
    "PASS: Conflicting revision protection"
  );

  const incomplete = reconcileTrophyRevisions(
    correction.editions,
    [
      {
        ...fixture(2022),

        edition: {
          ...fixture(2022).edition,
          seasonComplete: false,
        },
      },
    ],
    true,
    validate
  );

  assert.equal(
    incomplete.status,
    "rejected"
  );

  console.log(
    "PASS: Incomplete season protection"
  );

  const unauthorized = reconcileTrophyRevisions(
    correction.editions,
    [fixture(2022)],
    false,
    validate
  );

  assert.equal(
    unauthorized.status,
    "blocked"
  );

  assert.equal(
    unauthorized.editions.length,
    0
  );

  console.log(
    "PASS: Authorization protection"
  );

  const atomic = reconcileTrophyRevisions(
    correction.editions,
    [
      fixture(2022),
      fixture(2020),
    ],
    true,
    validate
  );

  assert.equal(
    atomic.status,
    "rejected"
  );

  assert.equal(
    atomic.editions.length,
    2
  );

  console.log(
    "PASS: Atomic revision validation"
  );

  const duplicateExisting =
    reconcileTrophyRevisions(
      [first, first],
      [],
      true,
      validate
    );

  assert.equal(
    duplicateExisting.status,
    "rejected"
  );

  assert.equal(
    duplicateExisting.editions.length,
    0
  );

  console.log(
    "PASS: Existing archive integrity"
  );

  const empty =
    emptyManagerTrophyArchive();

  const blockedRefresh =
    refreshManagerTrophyArchive(
      empty,
      {},
      false
    );

  assert.equal(
    blockedRefresh.status,
    "blocked"
  );

  const emptyRefresh =
    refreshManagerTrophyArchive(
      empty,
      {},
      true
    );

  assert.equal(
    emptyRefresh.status,
    "unchanged"
  );

  const sourceInput =
    createTrophySourceInput(
      empty,
      2025,
      true
    );

  assert.equal(
    sourceInput.publicationAuthorized,
    true
  );

  assert.deepEqual(
    sourceInput.weeklyEditions,
    []
  );

  assert.deepEqual(
    sourceInput.annualEditions,
    []
  );

  assert.deepEqual(
    sourceInput.superlativeEditions,
    []
  );

  const blockedSource =
    createTrophySourceInput(
      empty,
      2025,
      false
    );

  assert.equal(
    blockedSource.publicationAuthorized,
    false
  );

  console.log(
    "PASS: Unified refresh coordinator"
  );

  let loaderCalls = 0;

  const blockedProfile =
    await getManagerTrophyProfile({

      records: null,

      managerId: "tyler-laird",

      lastCompletedSeason: 2025,

      publicationAuthorized: false,

      loadArchive: async () => {

        loaderCalls += 1;

        return empty;
      },
    });

  assert.equal(loaderCalls, 0);

  assert.equal(
    blockedProfile.complete,
    false
  );

  assert.equal(
    blockedProfile.total,
    null
  );

  assert.equal(
    blockedProfile.trophies.length,
    0
  );

  console.log(
    "PASS: Unauthorized profile loader protection"
  );

  console.log(
    "All automatic Trophy Case refresh tests passed."
  );
}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;
});
