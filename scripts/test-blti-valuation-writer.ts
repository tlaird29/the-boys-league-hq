import assert from "node:assert/strict";

import {
  BLTI_NORMALIZATION_POLICY,
  calculateBltiWeightedScore,
} from "../lib/blti-normalization";

import {
  BLTI_WRITER_POLICY,
  BltiMemoryStorageAdapter,
  writeBltiTestValuations,
} from "../lib/blti-valuation-writer";

import type {
  BltiTestStorageAdapter,
} from "../lib/blti-valuation-writer";

import type {
  BltiStorageDataset,
  BltiStorageAuthorization,
} from "../lib/blti-valuation-storage";

const NOW =
  new Date("2026-11-30T12:00:00Z");

const AUTHORIZATION:
  BltiStorageAuthorization = {
    sourceAccessAuthorized: true,

    retentionAuthorized: true,

    authorizationEvidence:
      "Fictional test fixture only.",
  };

let passed = 0;

function check(
  condition: boolean,
  message: string
) {
  assert.ok(condition, message);

  passed++;

  console.log(`PASS: ${message}`);
}

function fixture(
  valueOffset = 0
): BltiStorageDataset {
  const positions = [
    "QB",
    "RB",
    "WR",
    "TE",
  ] as const;

  const players = Array.from(
    { length: 60 },
    (_, index) => {
      const value =
        30 + (index % 50) + valueOffset;

      const components = {
        market: value,
        recentProduction: value,
        seasonProduction: value,
        positionalScarcity: value,
        workload: value,
        consistency: value,
      };

      return {
        marketPlayerId:
          `fictional-market-${index}`,

        nflversePlayerId:
          `fictional-nfl-${index}`,

        playerName:
          `Fictional Player ${index}`,

        position:
          positions[index % 4],

        team: "PHI",

        season: 2026,

        throughWeek: 12,

        marketValue: 5000,

        experimentalValue:
          calculateBltiWeightedScore(
            components
          ),

        officialValue: null,

        identityConfidence: 95,

        recordedGames: 10,

        components,

        status:
          "experimental" as const,

        issues: [],

        historicalCalibrationVerified:
          false as const,

        readyForOfficialValuation:
          false as const,
      };
    }
  );

  return {
    formulaVersion:
      BLTI_NORMALIZATION_POLICY.version,

    calculatedAt:
      "2026-11-30T11:00:00Z",

    marketRetrievedAt:
      "2026-11-30T10:00:00Z",

    season: 2026,

    throughWeek: 12,

    weights:
      BLTI_NORMALIZATION_POLICY.weights,

    replacementRanks:
      BLTI_NORMALIZATION_POLICY
        .replacementRanks,

    replacementBaselines: {
      QB: 15,
      RB: 10,
      WR: 10,
      TE: 8,
    },

    totalMarketPlayers:
      players.length,

    valuedPlayers:
      players.length,

    unresolvedPlayers: 0,

    marketQualityPassed: true,

    identityMatchRate: 100,

    players,

    historicalCalibrationVerified: false,

    sourceAccessAuthorized: true,

    retentionAuthorized: true,

    readyForOfficialValuation: false,

    officialRulingsEnabled: false,

    automaticUpdatesEnabled: false,

    databaseWrites: 0,
  };
}

async function main() {
  const adapter =
    new BltiMemoryStorageAdapter();

  console.log(
    "\n--- Writer Policy ---"
  );

  check(
    BLTI_WRITER_POLICY
      .productionWritesEnabled === false,
    "Production writes disabled"
  );

  check(
    BLTI_WRITER_POLICY
      .officialRulingsEnabled === false,
    "Official rulings disabled"
  );

  check(
    BLTI_WRITER_POLICY
      .requireAtomicTransaction,
    "Atomic transaction required"
  );

  console.log(
    "\n--- Successful Test Storage ---"
  );

  const first =
    await writeBltiTestValuations(
      fixture(),
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    first.status === "test-written",
    "Valid fictional dataset written"
  );

  check(
    first.snapshotCount === 60,
    "All sixty snapshots included"
  );

  check(
    first.testSnapshotsWritten === 60,
    "Test write count accurate"
  );

  check(
    first.productionDatabaseWrites === 0,
    "No production database writes"
  );

  check(
    adapter.getRunCount() === 1,
    "One completed valuation run"
  );

  check(
    adapter.getSnapshotCount() === 60,
    "All snapshots stored together"
  );

  const stored =
    adapter.getRun(first.runKey!);

  check(
    stored?.run.status === "complete",
    "Stored run marked complete"
  );

  check(
    stored?.players.length === 60,
    "Player records stored"
  );

  check(
    stored?.identifiers.length === 60,
    "Player identifiers stored"
  );

  check(
    stored?.snapshots.every(
      snapshot =>
        snapshot.official_value === null &&
        !snapshot.ready_for_official_valuation
    ) === true,
    "All stored valuations experimental"
  );

  check(
    stored?.run.completed_at ===
      NOW.toISOString(),
    "Completion timestamp recorded"
  );

  console.log(
    "\n--- Duplicate Prevention ---"
  );

  const duplicate =
    await writeBltiTestValuations(
      fixture(),
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    duplicate.status === "duplicate",
    "Identical dataset recognized"
  );

  check(
    duplicate.runKey === first.runKey,
    "Identical run fingerprint preserved"
  );

  check(
    duplicate.testSnapshotsWritten === 0,
    "Duplicate writes prevented"
  );

  check(
    adapter.getRunCount() === 1 &&
    adapter.getSnapshotCount() === 60,
    "Duplicate does not change storage"
  );

  const reordered =
    fixture();

  reordered.players.reverse();

  const reorderedResult =
    await writeBltiTestValuations(
      reordered,
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    reorderedResult.status === "duplicate",
    "Player ordering does not create duplicate run"
  );

  console.log(
    "\n--- Authorization Protection ---"
  );

  const unauthorized =
    fixture();

  unauthorized.sourceAccessAuthorized =
    false;

  const denied =
    await writeBltiTestValuations(
      unauthorized,
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    denied.status === "blocked",
    "Unauthorized dataset blocked"
  );

  const deniedRetention =
    await writeBltiTestValuations(
      fixture(),
      {
        ...AUTHORIZATION,
        retentionAuthorized: false,
      },
      adapter,
      NOW
    );

  check(
    deniedRetention.status === "blocked",
    "Missing retention permission blocked"
  );

  const missingEvidence =
    await writeBltiTestValuations(
      fixture(),
      {
        ...AUTHORIZATION,
        authorizationEvidence: null,
      },
      adapter,
      NOW
    );

  check(
    missingEvidence.status === "blocked",
    "Missing authorization evidence blocked"
  );

  console.log(
    "\n--- Invalid Data Protection ---"
  );

  const stale =
    fixture();

  stale.marketRetrievedAt =
    "2026-11-20T10:00:00Z";

  const staleResult =
    await writeBltiTestValuations(
      stale,
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    staleResult.status === "blocked",
    "Outdated valuation dataset blocked"
  );

  const invalidCounts =
    fixture();

  invalidCounts.valuedPlayers = 59;

  const countResult =
    await writeBltiTestValuations(
      invalidCounts,
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    countResult.status === "blocked",
    "Inconsistent snapshot counts blocked"
  );

  const invalidScore =
    fixture();

  invalidScore.players[0]
    .experimentalValue = 99;

  const scoreResult =
    await writeBltiTestValuations(
      invalidScore,
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    scoreResult.status === "blocked",
    "Incorrect formula calculation blocked"
  );

  check(
    adapter.getRunCount() === 1 &&
    adapter.getSnapshotCount() === 60,
    "Rejected datasets leave storage unchanged"
  );

  console.log(
    "\n--- Transaction Failure and Recovery ---"
  );

  adapter.simulateNextWriteFailure();

  const failed =
    await writeBltiTestValuations(
      fixture(1),
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    failed.status === "failed",
    "Simulated transaction failure detected"
  );

  check(
    failed.testSnapshotsWritten === 0,
    "Failed transaction reports no writes"
  );

  check(
    adapter.getRunCount() === 1,
    "Failed transaction leaves no incomplete run"
  );

  check(
    adapter.getSnapshotCount() === 60,
    "Failed transaction leaves no partial snapshots"
  );

  const recovered =
    await writeBltiTestValuations(
      fixture(1),
      AUTHORIZATION,
      adapter,
      NOW
    );

  check(
    recovered.status === "test-written",
    "Failed transaction can be retried"
  );

  check(
    recovered.runKey !== first.runKey,
    "Changed valuation dataset creates new run"
  );

  check(
    adapter.getRunCount() === 2,
    "Both completed historical runs retained"
  );

  check(
    adapter.getSnapshotCount() === 120,
    "Historical snapshots preserved"
  );

  console.log(
    "\n--- Concurrent Test Writes ---"
  );

  const concurrent =
    await Promise.all([
      writeBltiTestValuations(
        fixture(2),
        AUTHORIZATION,
        adapter,
        NOW
      ),

      writeBltiTestValuations(
        fixture(2),
        AUTHORIZATION,
        adapter,
        NOW
      ),
    ]);

  check(
    concurrent.filter(
      result =>
        result.status === "test-written"
    ).length === 1,
    "One concurrent test write succeeds"
  );

  check(
    concurrent.filter(
      result =>
        result.status === "duplicate"
    ).length === 1,
    "Concurrent duplicate recognized"
  );

  check(
    adapter.getRunCount() === 3 &&
    adapter.getSnapshotCount() === 180,
    "Concurrent requests do not duplicate snapshots"
  );

  console.log(
    "\n--- Stored Record Integrity ---"
  );

  const copied =
    adapter.getRun(first.runKey!);

  copied!.snapshots[0]
    .experimental_value = 0;

  const original =
    adapter.getRun(first.runKey!);

  check(
    original?.snapshots[0]
      .experimental_value === 30,
    "Returned records cannot mutate stored snapshots"
  );

  console.log(
    "\n--- Production Protection ---"
  );

  let productionAdapterCalled = false;

  const forbiddenAdapter = {
    environment: "production",

    async atomicWrite() {
      productionAdapterCalled = true;

      throw new Error(
        "Production adapter must not execute."
      );
    },
  } as unknown as BltiTestStorageAdapter;

  const forbidden =
    await writeBltiTestValuations(
      fixture(),
      AUTHORIZATION,
      forbiddenAdapter,
      NOW
    );

  check(
    forbidden.status === "blocked",
    "Production adapter rejected"
  );

  check(
    productionAdapterCalled === false,
    "Production adapter never invoked"
  );

  check(
    forbidden.productionDatabaseWrites === 0,
    "Production database remains untouched"
  );

  check(
    forbidden.officialRulingsEnabled === false,
    "Official trade rulings remain disabled"
  );

  console.log(
    "\n--- BLTI WRITER TEST REPORT ---"
  );

  console.log(
    JSON.stringify(
      {
        testsPassed: passed,

        testRuns:
          adapter.getRunCount(),

        testSnapshots:
          adapter.getSnapshotCount(),

        fictionalFixturesOnly: true,

        productionDatabaseWrites: 0,

        externalProviderRequests: 0,

        officialRulingsEnabled: false,
      },
      null,
      2
    )
  );

  console.log(
    `\nSUCCESS: ${passed} BLTI writer tests passed.`
  );
}

main().catch(error => {
  console.error(error);

  process.exitCode = 1;
});