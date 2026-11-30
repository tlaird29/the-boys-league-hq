import {
  BLTI_NORMALIZATION_POLICY,
  calculateBltiWeightedScore,
} from "../lib/blti-normalization";

import {
  createBltiStorageRunKey,
  evaluateBltiStorageEligibility,
  prepareBltiStorage,
} from "../lib/blti-valuation-storage";

import type {
  BltiStorageDataset,
  BltiStorageAuthorization,
} from "../lib/blti-valuation-storage";

const TEST_NOW =
  new Date("2026-11-30T12:00:00Z");

let passedTests = 0;

function assert(
  condition: boolean,
  message: string
) {
  if (!condition) {
    throw new Error(
      `FAIL: ${message}`
    );
  }

  passedTests++;

  console.log(
    `PASS: ${message}`
  );
}

function fixture(): BltiStorageDataset {
  const components = {
    market: 80,

    recentProduction: 90,

    seasonProduction: 70,

    positionalScarcity: 60,

    workload: 80,

    consistency: 50,
  };

  return {
    formulaVersion:
      BLTI_NORMALIZATION_POLICY.version,

    calculatedAt:
      "2026-11-30T11:30:00Z",

    marketRetrievedAt:
      "2026-11-30T11:00:00Z",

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

    totalMarketPlayers: 1,

    valuedPlayers: 1,

    unresolvedPlayers: 0,

    marketQualityPassed: true,

    identityMatchRate: 100,

    players: [
      {
        marketPlayerId:
          "fictional-market-001",

        nflversePlayerId:
          "fictional-nfl-001",

        playerName:
          "Fictional Test Player",

        position: "RB",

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

        status: "experimental",

        issues: [
          "Fictional test fixture only.",
        ],

        historicalCalibrationVerified:
          false,

        readyForOfficialValuation:
          false,
      },
    ],

    historicalCalibrationVerified:
      false,

    sourceAccessAuthorized: true,

    retentionAuthorized: true,

    readyForOfficialValuation:
      false,

    officialRulingsEnabled: false,

    automaticUpdatesEnabled: false,

    databaseWrites: 0,
  };
}

function authorization():
  BltiStorageAuthorization {
  return {
    sourceAccessAuthorized: true,

    retentionAuthorized: true,

    authorizationEvidence:
      "Fictional authorization for isolated testing only.",
  };
}

function runPreparationTests() {
  console.log(
    "\n--- BLTI Storage Preparation Tests ---"
  );

  const dataset =
    fixture();

  const result =
    prepareBltiStorage(
      dataset,

      authorization(),

      TEST_NOW
    );

  assert(
    result.status === "prepared",
    "Authorized fictional dataset prepared"
  );

  assert(
    result.run !== null,
    "Valuation run record prepared"
  );

  assert(
    result.players.length === 1,
    "Player identity record prepared"
  );

  assert(
    result.identifiers.length === 1,
    "Provider identifier record prepared"
  );

  assert(
    result.snapshots.length === 1,
    "Valuation snapshot prepared"
  );

  assert(
    result.run?.status === "pending",
    "Prepared run not marked complete"
  );

  assert(
    result.snapshots[0]
      .experimental_value ===
    dataset.players[0]
      .experimentalValue,
    "Experimental value preserved"
  );

  assert(
    result.snapshots[0]
      .market_score === 80,
    "Market component preserved"
  );

  assert(
    result.snapshots[0]
      .recent_production_score === 90,
    "Recent production component preserved"
  );

  assert(
    result.snapshots[0]
      .season_production_score === 70,
    "Season production component preserved"
  );

  assert(
    result.snapshots[0]
      .positional_scarcity_score === 60,
    "Positional scarcity component preserved"
  );

  assert(
    result.snapshots[0]
      .workload_score === 80,
    "Workload component preserved"
  );

  assert(
    result.snapshots[0]
      .consistency_score === 50,
    "Consistency component preserved"
  );

  assert(
    result.players[0]
      .identity_verified === false,
    "Provisional player identity not marked verified"
  );

  assert(
    result.identifiers[0]
      .provider_player_id ===
      "fictional-market-001",
    "Provider player identifier preserved"
  );

  assert(
    result.snapshots[0]
      .official_value === null,
    "Official valuation remains unavailable"
  );

  assert(
    result.officialRulingsEnabled === false,
    "Official trade rulings remain disabled"
  );

  assert(
    result.databaseWrites === 0,
    "Preparation performs no database writes"
  );
}

function runAuthorizationTests() {
  console.log(
    "\n--- Storage Authorization Tests ---"
  );

  const noAccess =
    fixture();

  noAccess.sourceAccessAuthorized =
    false;

  const accessResult =
    prepareBltiStorage(
      noAccess,

      authorization(),

      TEST_NOW
    );

  assert(
    accessResult.status === "blocked",
    "Unauthorized source dataset blocked"
  );

  assert(
    accessResult.run === null,
    "Unauthorized dataset creates no run record"
  );

  assert(
    accessResult.players.length === 0 &&
    accessResult.identifiers.length === 0 &&
    accessResult.snapshots.length === 0,
    "Unauthorized dataset creates no storage records"
  );

  const noRetention =
    fixture();

  noRetention.retentionAuthorized =
    false;

  assert(
    prepareBltiStorage(
      noRetention,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Unverified retention permission blocks storage"
  );

  assert(
    prepareBltiStorage(
      fixture(),

      {
        ...authorization(),

        sourceAccessAuthorized: false,
      },

      TEST_NOW
    ).status === "blocked",
    "Missing independent source authorization blocks storage"
  );

  assert(
    prepareBltiStorage(
      fixture(),

      {
        ...authorization(),

        retentionAuthorized: false,
      },

      TEST_NOW
    ).status === "blocked",
    "Missing independent retention authorization blocks storage"
  );

  assert(
    prepareBltiStorage(
      fixture(),

      {
        ...authorization(),

        authorizationEvidence: null,
      },

      TEST_NOW
    ).status === "blocked",
    "Missing authorization evidence blocks storage"
  );
}

function runQualityTests() {
  console.log(
    "\n--- Storage Quality Tests ---"
  );

  const stale =
    fixture();

  stale.marketRetrievedAt =
    "2026-11-25T11:00:00Z";

  assert(
    prepareBltiStorage(
      stale,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Stale market dataset rejected"
  );

  const future =
    fixture();

  future.calculatedAt =
    "2026-12-01T11:00:00Z";

  assert(
    prepareBltiStorage(
      future,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Future calculation timestamp rejected"
  );

  const invalidTime =
    fixture();

  invalidTime.marketRetrievedAt =
    "invalid-date";

  assert(
    prepareBltiStorage(
      invalidTime,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Invalid timestamp rejected"
  );

  const badQuality =
    fixture();

  badQuality.marketQualityPassed =
    false;

  assert(
    prepareBltiStorage(
      badQuality,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Failed market quality blocks storage"
  );

  const lowConfidence =
    fixture();

  lowConfidence.players[0]
    .identityConfidence = 85;

  assert(
    prepareBltiStorage(
      lowConfidence,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Insufficient identity confidence blocks storage"
  );

  const smallSample =
    fixture();

  smallSample.players[0]
    .recordedGames = 2;

  assert(
    prepareBltiStorage(
      smallSample,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Insufficient recorded games blocks storage"
  );

  const formulaMismatch =
    fixture();

  formulaMismatch.players[0]
    .experimentalValue = 99;

  assert(
    prepareBltiStorage(
      formulaMismatch,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Incorrect weighted score blocks storage"
  );

  const invalidComponent =
    fixture();

  invalidComponent.players[0]
    .components!.market = 101;

  assert(
    prepareBltiStorage(
      invalidComponent,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Out-of-range component rejected"
  );

  const badCount =
    fixture();

  badCount.totalMarketPlayers = 2;

  assert(
    prepareBltiStorage(
      badCount,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Inconsistent dataset counts rejected"
  );

  const badSeason =
    fixture();

  badSeason.season = 2019;

  assert(
    prepareBltiStorage(
      badSeason,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Invalid NFL season rejected"
  );

  const badWeek =
    fixture();

  badWeek.throughWeek = 19;

  assert(
    prepareBltiStorage(
      badWeek,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Invalid regular season week rejected"
  );

  const badVersion =
    fixture();

  badVersion.formulaVersion =
    "unsupported-version" as
      BltiStorageDataset["formulaVersion"];

  assert(
    prepareBltiStorage(
      badVersion,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Unsupported formula version rejected"
  );
}

function runDuplicateTests() {
  console.log(
    "\n--- Storage Duplicate Protection Tests ---"
  );

  const dataset =
    fixture();

  const first =
    createBltiStorageRunKey(
      dataset
    );

  const second =
    createBltiStorageRunKey(
      fixture()
    );

  assert(
    first === second,
    "Identical datasets generate identical run keys"
  );

  assert(
    first.length === 64,
    "Run key uses SHA-256 fingerprint"
  );

  const recalculated =
    fixture();

  recalculated.calculatedAt =
    "2026-11-30T11:45:00Z";

  assert(
    createBltiStorageRunKey(
      recalculated
    ) === first,
    "Calculation retries preserve duplicate protection"
  );

  const changed =
    fixture();

  changed.marketRetrievedAt =
    "2026-11-30T11:15:00Z";

  assert(
    createBltiStorageRunKey(
      changed
    ) !== first,
    "New market snapshot generates new run key"
  );

  const duplicate =
    fixture();

  duplicate.players.push({
    ...duplicate.players[0],
  });

  duplicate.totalMarketPlayers = 2;

  duplicate.valuedPlayers = 2;

  assert(
    prepareBltiStorage(
      duplicate,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Duplicate player records rejected"
  );

  const duplicateNfl =
    fixture();

  duplicateNfl.players.push({
    ...duplicateNfl.players[0],

    marketPlayerId:
      "fictional-market-002",
  });

  duplicateNfl.totalMarketPlayers = 2;

  duplicateNfl.valuedPlayers = 2;

  assert(
    prepareBltiStorage(
      duplicateNfl,

      authorization(),

      TEST_NOW
    ).status === "blocked",
    "Duplicate NFL identity assignments rejected"
  );
}

function runUnresolvedTests() {
  console.log(
    "\n--- Unresolved Player Storage Tests ---"
  );

  const dataset =
    fixture();

  dataset.players.push({
    ...dataset.players[0],

    marketPlayerId:
      "fictional-unresolved-002",

    nflversePlayerId: null,

    experimentalValue: null,

    components: null,

    identityConfidence: 0,

    recordedGames: 0,

    status: "identity-unresolved",
  });

  dataset.totalMarketPlayers = 2;

  dataset.unresolvedPlayers = 1;

  const result =
    prepareBltiStorage(
      dataset,

      authorization(),

      TEST_NOW
    );

  assert(
    result.status === "prepared",
    "Valid valuations retained alongside unresolved players"
  );

  assert(
    result.snapshots.length === 1,
    "Unresolved player excluded from valuation snapshots"
  );

  assert(
    result.players.length === 1,
    "Unresolved identity excluded from player storage"
  );

  assert(
    result.run?.unresolved_players === 1,
    "Unresolved player count preserved"
  );

  const empty =
    fixture();

  empty.players = [];

  empty.totalMarketPlayers = 0;

  empty.valuedPlayers = 0;

  assert(
    evaluateBltiStorageEligibility(
      empty,

      authorization(),

      TEST_NOW
    ).eligible === false,
    "Empty valuation run blocked"
  );
}

function main() {
  runPreparationTests();

  runAuthorizationTests();

  runQualityTests();

  runDuplicateTests();

  runUnresolvedTests();

  console.log(
    "\n--- BLTI Storage Summary ---"
  );

  console.log(
    JSON.stringify(
      {
        passedTests,

        fictionalFixturesOnly: true,

        productionDataStored: false,

        databaseWrites: 0,

        automaticWritesEnabled: false,

        officialRulingsEnabled: false,
      },
      null,
      2
    )
  );

  console.log(
    `\nSUCCESS: ${passedTests} BLTI storage tests passed.`
  );
}

try {
  main();
} catch (error) {
  console.error(
    "\nBLTI storage validation failed."
  );

  console.error(error);

  process.exitCode = 1;
}