import assert from "node:assert/strict";

import {
  BLTI_NORMALIZATION_POLICY,
  calculateBltiWeightedScore,
} from "../lib/blti-normalization";

import {
  createBltiStorageRunKey,
} from "../lib/blti-valuation-storage";

import {
  BLTI_READER_POLICY,
  BltiMemoryReaderAdapter,
  readBltiTestValuations,
  validateBltiStoredDatasets,
} from "../lib/blti-valuation-reader";

import {
  resolveBltiTradePlayers,
} from "../lib/blti-valuation-fallback";

import type {
  BltiStorageDataset,
} from "../lib/blti-valuation-storage";

import type {
  BltiStoredDatasetRecord,
  BltiTestReaderAdapter,
} from "../lib/blti-valuation-reader";

const NOW =
  new Date("2026-11-30T12:00:00Z");

const CONTEXT = {
  season: 2026,

  expectedWeek: 12,

  now: NOW,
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
  ageHours = 2,

  throughWeek = 12,

  valueOffset = 0
): BltiStoredDatasetRecord {
  const positions = [
    "QB",
    "RB",
    "WR",
    "TE",
  ] as const;

  const marketTime =
    NOW.getTime() -
    ageHours * 3600000;

  const calculatedTime =
    Math.min(
      marketTime + 1800000,
      NOW.getTime()
    );

  const players = Array.from(
    { length: 60 },

    (_, index) => {
      const value =
        30 + index % 50 + valueOffset;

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

        throughWeek,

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

  const dataset: BltiStorageDataset = {
    formulaVersion:
      BLTI_NORMALIZATION_POLICY.version,

    calculatedAt:
      new Date(calculatedTime).toISOString(),

    marketRetrievedAt:
      new Date(marketTime).toISOString(),

    season: 2026,

    throughWeek,

    weights:
      BLTI_NORMALIZATION_POLICY.weights,

    replacementRanks:
      BLTI_NORMALIZATION_POLICY.replacementRanks,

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

  return {
    runId:
      `fictional-run-${ageHours}-${throughWeek}-${valueOffset}`,

    runKey:
      createBltiStorageRunKey(dataset),

    status: "complete",

    completedAt:
      new Date(calculatedTime).toISOString(),

    authorizationEvidence:
      "Fictional test authorization only.",

    snapshotCount:
      players.length,

    dataset,
  };
}

async function main() {
  check(
    BLTI_READER_POLICY
      .productionReadsEnabled === false,

    "Production reads disabled"
  );

  check(
    BLTI_READER_POLICY
      .productionWritesEnabled === false,

    "Production writes disabled"
  );

  const fresh =
    fixture();

  const adapter =
    new BltiMemoryReaderAdapter([
      fresh,
    ]);

  const result =
    await readBltiTestValuations(
      adapter,
      CONTEXT
    );

  check(
    result.status === "available",

    "Valid stored dataset retrieved"
  );

  check(
    result.recordsAccepted === 1,

    "Completed valuation record accepted"
  );

  check(
    result.selection.status === "fallback",

    "Stored dataset connected to fallback system"
  );

  check(
    result.selection.assessment
      ?.freshness === "fresh",

    "Freshness correctly classified"
  );

  check(
    result.selection.candidate
      ?.dataset.players.length === 60,

    "Complete player dataset preserved"
  );

  const tradePlayers =
    resolveBltiTradePlayers(
      result.selection,

      [
        "fictional-nfl-0",
        "fictional-nfl-1",
      ]
    );

  check(
    tradePlayers.complete,

    "Requested stored players resolved"
  );

  check(
    tradePlayers.experimentalEvaluationAvailable,

    "Fresh stored snapshot supports experimental evaluation"
  );

  check(
    tradePlayers.officialRulingsEnabled === false,

    "Official rulings remain disabled"
  );

  const missing =
    resolveBltiTradePlayers(
      result.selection,

      [
        "fictional-nfl-0",
        "missing-player",
      ]
    );

  check(
    !missing.complete &&
    !missing.experimentalEvaluationAvailable,

    "Missing player blocks evaluation"
  );

  const stale =
    validateBltiStoredDatasets(
      [fixture(72)],

      CONTEXT
    );

  check(
    stale.selection.status === "fallback",

    "Stale snapshot retained as fallback"
  );

  const stalePlayers =
    resolveBltiTradePlayers(
      stale.selection,

      ["fictional-nfl-0"]
    );

  check(
    stalePlayers.displayOnly &&
    !stalePlayers.experimentalEvaluationAvailable,

    "Stale valuations are display only"
  );

  const expired =
    validateBltiStoredDatasets(
      [fixture(169)],

      CONTEXT
    );

  check(
    expired.selection.status === "unavailable",

    "Expired valuation rejected"
  );

  const lagged =
    validateBltiStoredDatasets(
      [fixture(2, 11)],

      CONTEXT
    );

  check(
    lagged.selection.assessment
      ?.statisticalWeekLag === 1,

    "One-week statistical lag identified"
  );

  const laggedPlayers =
    resolveBltiTradePlayers(
      lagged.selection,

      ["fictional-nfl-0"]
    );

  check(
    laggedPlayers.displayOnly,

    "Lagged statistical snapshot is display only"
  );

  const tooOld =
    validateBltiStoredDatasets(
      [fixture(2, 10)],

      CONTEXT
    );

  check(
    tooOld.selection.status === "unavailable",

    "Excessive statistical lag rejected"
  );

  const future =
    validateBltiStoredDatasets(
      [fixture(2, 13)],

      CONTEXT
    );

  check(
    future.selection.status === "unavailable",

    "Future statistical week rejected"
  );

  const crossSeason =
    fixture();

  crossSeason.dataset.season = 2025;

  crossSeason.dataset.players =
    crossSeason.dataset.players.map(
      player => ({
        ...player,

        season: 2025,
      })
    );

  crossSeason.runKey =
    createBltiStorageRunKey(
      crossSeason.dataset
    );

  check(
    validateBltiStoredDatasets(
      [crossSeason],
      CONTEXT
    ).selection.status === "unavailable",

    "Cross-season snapshot rejected"
  );

  const unauthorized =
    fixture();

  unauthorized.dataset
    .sourceAccessAuthorized = false;

  check(
    validateBltiStoredDatasets(
      [unauthorized],
      CONTEXT
    ).candidates.length === 0,

    "Unauthorized dataset rejected"
  );

  const noRetention =
    fixture();

  noRetention.dataset
    .retentionAuthorized = false;

  check(
    validateBltiStoredDatasets(
      [noRetention],
      CONTEXT
    ).candidates.length === 0,

    "Unauthorized retention rejected"
  );

  const incomplete =
    fixture();

  incomplete.snapshotCount = 59;

  check(
    validateBltiStoredDatasets(
      [incomplete],
      CONTEXT
    ).candidates.length === 0,

    "Incomplete snapshot count rejected"
  );

  const tampered =
    fixture();

  tampered.dataset.players[0]
    .experimentalValue = 99;

  check(
    validateBltiStoredDatasets(
      [tampered],
      CONTEXT
    ).candidates.length === 0,

    "Changed valuation fingerprint rejected"
  );

  const wrongFormula =
    fixture();

  wrongFormula.dataset.players[0]
    .experimentalValue = 99;

  wrongFormula.runKey =
    createBltiStorageRunKey(
      wrongFormula.dataset
    );

  check(
    validateBltiStoredDatasets(
      [wrongFormula],
      CONTEXT
    ).candidates.length === 0,

    "Incorrect valuation formula rejected"
  );

  const malformed =
    validateBltiStoredDatasets(
      [
        null,

        {},

        "invalid",

        fresh,
      ],

      CONTEXT
    );

  check(
    malformed.candidates.length === 1 &&
    malformed.rejectedRecords.length === 3,

    "Malformed records isolated without losing valid records"
  );

  const duplicate =
    validateBltiStoredDatasets(
      [fresh, fresh],

      CONTEXT
    );

  check(
    duplicate.candidates.length === 1 &&
    duplicate.rejectedRecords.length === 1,

    "Duplicate stored records rejected"
  );

  const newest =
    fixture(1);

  const ordered =
    validateBltiStoredDatasets(
      [
        fixture(10),

        newest,

        fixture(5),
      ],

      CONTEXT
    );

  check(
    ordered.selection.candidate
      ?.dataset.marketRetrievedAt ===
        newest.dataset.marketRetrievedAt,

    "Newest eligible valuation selected"
  );

  const empty =
    await readBltiTestValuations(
      new BltiMemoryReaderAdapter(),

      CONTEXT
    );

  check(
    empty.status === "unavailable",

    "Empty database handled safely"
  );

  adapter.simulateNextReadFailure();

  const failed =
    await readBltiTestValuations(
      adapter,

      CONTEXT
    );

  check(
    failed.status === "failed",

    "Reader failure handled safely"
  );

  const recovered =
    await readBltiTestValuations(
      adapter,

      CONTEXT
    );

  check(
    recovered.status === "available",

    "Reader recovers after temporary failure"
  );

  const invalidLimit =
    await readBltiTestValuations(
      adapter,

      CONTEXT,

      26
    );

  check(
    invalidLimit.status === "blocked",

    "Excessive retrieval limit blocked"
  );

  let productionCalled = false;

  const productionAdapter = {
    environment: "production",

    async loadCompletedDatasets() {
      productionCalled = true;

      return [];
    },
  } as unknown as BltiTestReaderAdapter;

  const blocked =
    await readBltiTestValuations(
      productionAdapter,

      CONTEXT
    );

  check(
    blocked.status === "blocked" &&
    !productionCalled,

    "Production adapter cannot execute"
  );

  check(
    result.productionDatabaseReads === 0 &&
    result.productionDatabaseWrites === 0,

    "No production database operations"
  );

  console.log(
    `\nSUCCESS: ${passed} BLTI reader tests passed.`
  );
}

main().catch(error => {
  console.error(error);

  process.exitCode = 1;
});