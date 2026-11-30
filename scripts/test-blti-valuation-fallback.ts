import {
  BLTI_NORMALIZATION_POLICY,
  calculateBltiWeightedScore,
} from "../lib/blti-normalization";

import {
  BLTI_FALLBACK_POLICY,
  classifyBltiFreshness,
  assessBltiFallbackCandidate,
  selectBltiValuationDataset,
  resolveBltiValuationDataset,
  resolveBltiTradePlayers,
} from "../lib/blti-valuation-fallback";

import type {
  BltiFallbackCandidate,
  BltiFallbackContext,
} from "../lib/blti-valuation-fallback";

import type {
  BltiStorageDataset,
} from "../lib/blti-valuation-storage";

const NOW =
  new Date(
    "2026-11-30T12:00:00Z"
  );

const CONTEXT: BltiFallbackContext = {
  season: 2026,

  expectedWeek: 12,

  now: NOW,
};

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

function hoursAgo(
  hours: number
): string {
  return new Date(
    NOW.getTime() -
    hours * 3600000
  ).toISOString();
}

function fixture(
  origin: "live" | "stored" = "live",

  ageHours = 2,

  throughWeek = 12,

  season = 2026
): BltiFallbackCandidate {
  const positions = [
    "QB",
    "RB",
    "WR",
    "TE",
  ] as const;

  const players:
    BltiStorageDataset["players"] =
      Array.from(
        { length: 60 },

        (_, index) => {
          const components = {
            market:
              80 - index / 2,

            recentProduction: 80,

            seasonProduction: 70,

            positionalScarcity: 60,

            workload: 75,

            consistency: 65,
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

            season,

            throughWeek,

            marketValue:
              5000 - index * 20,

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
          };
        }
      );

  return {
    origin,

    authorizationEvidence:
      "Fictional authorization for isolated testing only.",

    dataset: {
      formulaVersion:
        BLTI_NORMALIZATION_POLICY.version,

      calculatedAt:
        hoursAgo(ageHours - 1),

      marketRetrievedAt:
        hoursAgo(ageHours),

      season,

      throughWeek,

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

      historicalCalibrationVerified:
        false,

      sourceAccessAuthorized: true,

      retentionAuthorized: true,

      readyForOfficialValuation:
        false,

      officialRulingsEnabled:
        false,

      automaticUpdatesEnabled:
        false,

      databaseWrites: 0,
    },
  };
}

function runFreshnessTests() {
  console.log(
    "\n--- BLTI Freshness Tests ---"
  );

  assert(
    classifyBltiFreshness(
      hoursAgo(2),

      hoursAgo(1),

      NOW
    ).freshness === "fresh",

    "Recent market data classified as fresh"
  );

  assert(
    classifyBltiFreshness(
      hoursAgo(48),

      hoursAgo(47),

      NOW
    ).freshness === "fresh",

    "Exact 48-hour freshness boundary accepted"
  );

  assert(
    classifyBltiFreshness(
      hoursAgo(49),

      hoursAgo(48),

      NOW
    ).freshness === "stale",

    "Market data older than 48 hours marked stale"
  );

  assert(
    classifyBltiFreshness(
      hoursAgo(168),

      hoursAgo(167),

      NOW
    ).freshness === "stale",

    "Exact seven-day fallback boundary accepted"
  );

  assert(
    classifyBltiFreshness(
      hoursAgo(169),

      hoursAgo(168),

      NOW
    ).freshness === "expired",

    "Market data older than seven days expires"
  );

  assert(
    classifyBltiFreshness(
      hoursAgo(-2),

      hoursAgo(-3),

      NOW
    ).freshness === "invalid",

    "Future timestamps rejected"
  );

  assert(
    classifyBltiFreshness(
      hoursAgo(1),

      hoursAgo(2),

      NOW
    ).freshness === "invalid",

    "Incorrect timestamp ordering rejected"
  );

  assert(
    classifyBltiFreshness(
      "invalid",

      hoursAgo(1),

      NOW
    ).freshness === "invalid",

    "Malformed timestamp rejected"
  );

  assert(
    classifyBltiFreshness(
      hoursAgo(2),

      hoursAgo(1),

      new Date("invalid")
    ).freshness === "invalid",

    "Invalid reference date rejected"
  );
}

function runQualityTests() {
  console.log(
    "\n--- BLTI Dataset Quality Tests ---"
  );

  const good =
    assessBltiFallbackCandidate(
      fixture(),

      CONTEXT
    );

  assert(
    good.eligible,

    "Complete fictional dataset accepted"
  );

  assert(
    good.valuedPlayers === 60,

    "Valuation coverage counted correctly"
  );

  assert(
    good.coverageRate === 100,

    "Valuation coverage percentage calculated"
  );

  assert(
    good.positionCoverage.QB === 15 &&
    good.positionCoverage.RB === 15 &&
    good.positionCoverage.WR === 15 &&
    good.positionCoverage.TE === 15,

    "Position coverage calculated correctly"
  );

  const unauthorized =
    fixture();

  unauthorized.dataset
    .sourceAccessAuthorized = false;

  assert(
    !assessBltiFallbackCandidate(
      unauthorized,

      CONTEXT
    ).eligible,

    "Unauthorized source blocked"
  );

  const missingEvidence =
    fixture();

  missingEvidence
    .authorizationEvidence = null;

  assert(
    !assessBltiFallbackCandidate(
      missingEvidence,

      CONTEXT
    ).eligible,

    "Missing authorization evidence blocked"
  );

  const noRetention =
    fixture("stored");

  noRetention.dataset
    .retentionAuthorized = false;

  assert(
    !assessBltiFallbackCandidate(
      noRetention,

      CONTEXT
    ).eligible,

    "Unauthorized historical retention blocked"
  );

  const badQuality =
    fixture();

  badQuality.dataset
    .marketQualityPassed = false;

  assert(
    !assessBltiFallbackCandidate(
      badQuality,

      CONTEXT
    ).eligible,

    "Failed market quality blocked"
  );

  const wrongSeason =
    fixture(
      "stored",

      2,

      12,

      2025
    );

  assert(
    !assessBltiFallbackCandidate(
      wrongSeason,

      CONTEXT
    ).eligible,

    "Cross-season fallback rejected"
  );

  assert(
    assessBltiFallbackCandidate(
      fixture("stored", 24, 11),

      CONTEXT
    ).eligible,

    "One-week statistical fallback accepted"
  );

  assert(
    !assessBltiFallbackCandidate(
      fixture("stored", 24, 10),

      CONTEXT
    ).eligible,

    "Excessive statistical lag rejected"
  );

  assert(
    !assessBltiFallbackCandidate(
      fixture("live", 2, 11),

      CONTEXT
    ).eligible,

    "Incomplete live statistical week rejected"
  );

  assert(
    !assessBltiFallbackCandidate(
      fixture("stored", 2, 13),

      CONTEXT
    ).eligible,

    "Future statistical week rejected"
  );

  const duplicate =
    fixture();

  duplicate.dataset.players[1]
    .marketPlayerId =
      duplicate.dataset.players[0]
        .marketPlayerId;

  assert(
    !assessBltiFallbackCandidate(
      duplicate,

      CONTEXT
    ).eligible,

    "Duplicate market identity rejected"
  );

  const duplicateNfl =
    fixture();

  duplicateNfl.dataset.players[1]
    .nflversePlayerId =
      duplicateNfl.dataset.players[0]
        .nflversePlayerId;

  assert(
    !assessBltiFallbackCandidate(
      duplicateNfl,

      CONTEXT
    ).eligible,

    "Duplicate NFL identity rejected"
  );

  const badCounts =
    fixture();

  badCounts.dataset
    .valuedPlayers = 59;

  assert(
    !assessBltiFallbackCandidate(
      badCounts,

      CONTEXT
    ).eligible,

    "Inconsistent valuation counts rejected"
  );

  const insufficient =
    fixture();

  insufficient.dataset.players =
    insufficient.dataset.players
      .slice(0, 40);

  insufficient.dataset
    .totalMarketPlayers = 40;

  insufficient.dataset
    .valuedPlayers = 40;

  assert(
    !assessBltiFallbackCandidate(
      insufficient,

      CONTEXT
    ).eligible,

    "Insufficient overall coverage rejected"
  );

  const missingPosition =
    fixture();

  for (
    const player of
      missingPosition.dataset.players
  ) {
    if (player.position === "TE") {
      player.position = "WR";
    }
  }

  assert(
    !assessBltiFallbackCandidate(
      missingPosition,

      CONTEXT
    ).eligible,

    "Missing positional coverage rejected"
  );

  const lowConfidence =
    fixture();

  lowConfidence.dataset.players[0]
    .identityConfidence = 85;

  assert(
    !assessBltiFallbackCandidate(
      lowConfidence,

      CONTEXT
    ).eligible,

    "Low-confidence identity rejected"
  );

  const invalidValue =
    fixture();

  invalidValue.dataset.players[0]
    .experimentalValue = 101;

  assert(
    !assessBltiFallbackCandidate(
      invalidValue,

      CONTEXT
    ).eligible,

    "Out-of-range valuation rejected"
  );

  const badFormula =
    fixture();

  badFormula.dataset.players[0]
    .experimentalValue = 99;

  assert(
    !assessBltiFallbackCandidate(
      badFormula,

      CONTEXT
    ).eligible,

    "Incorrect weighted valuation rejected"
  );

  const missingBaseline =
    fixture();

  missingBaseline.dataset
    .replacementBaselines.TE = null;

  assert(
    !assessBltiFallbackCandidate(
      missingBaseline,

      CONTEXT
    ).eligible,

    "Missing replacement baseline rejected"
  );

  const smallSample =
    fixture();

  smallSample.dataset.players[0]
    .recordedGames = 2;

  assert(
    !assessBltiFallbackCandidate(
      smallSample,

      CONTEXT
    ).eligible,

    "Insufficient performance sample rejected"
  );
}

function runSelectionTests() {
  console.log(
    "\n--- BLTI Fallback Selection Tests ---"
  );

  const live =
    fixture("live", 2);

  const stored =
    fixture("stored", 24);

  const preferred =
    selectBltiValuationDataset(
      live,

      [stored],

      CONTEXT
    );

  assert(
    preferred.status === "live",

    "Fresh live valuation preferred"
  );

  const fallback =
    selectBltiValuationDataset(
      null,

      [stored],

      CONTEXT
    );

  assert(
    fallback.status === "fallback",

    "Stored valuation selected when live data is missing"
  );

  const failedLive =
    fixture();

  failedLive.dataset
    .marketQualityPassed = false;

  assert(
    selectBltiValuationDataset(
      failedLive,

      [stored],

      CONTEXT
    ).status === "fallback",

    "Failed live dataset triggers fallback"
  );

  const newest =
    fixture("stored", 4);

  const older =
    fixture("stored", 40);

  assert(
    selectBltiValuationDataset(
      null,

      [older, newest],

      CONTEXT
    ).candidate === newest,

    "Newest eligible stored snapshot selected"
  );

  assert(
    selectBltiValuationDataset(
      fixture("live", 20),

      [newest],

      CONTEXT
    ).candidate === newest,

    "Newer stored data prevents valuation regression"
  );

  const stale =
    selectBltiValuationDataset(
      null,

      [fixture("stored", 72)],

      CONTEXT
    );

  assert(
    stale.status === "fallback" &&
    stale.assessment?.freshness ===
      "stale",

    "Stale fallback explicitly identified"
  );

  assert(
    selectBltiValuationDataset(
      fixture("live", 72),

      [],

      CONTEXT
    ).status === "unavailable",

    "Stale live data cannot masquerade as fresh"
  );

  assert(
    selectBltiValuationDataset(
      null,

      [fixture("stored", 200)],

      CONTEXT
    ).status === "unavailable",

    "Expired fallback rejected"
  );

  assert(
    selectBltiValuationDataset(
      null,

      [],

      CONTEXT
    ).status === "unavailable",

    "Missing datasets return unavailable status"
  );

  assert(
    selectBltiValuationDataset(
      stored,

      [],

      CONTEXT
    ).status === "unavailable",

    "Incorrect candidate origin rejected"
  );

  assert(
    preferred.officialRulingsEnabled ===
      false,

    "Official rulings remain disabled"
  );
}

function runTradeCoverageTests() {
  console.log(
    "\n--- BLTI Trade Coverage Tests ---"
  );

  const selection =
    selectBltiValuationDataset(
      fixture(),

      [],

      CONTEXT
    );

  const complete =
    resolveBltiTradePlayers(
      selection,

      [
        "fictional-nfl-0",

        "fictional-nfl-1",
      ]
    );

  assert(
    complete.complete,

    "All requested players resolved"
  );

  assert(
    complete.players.length === 2,

    "Requested player valuations returned"
  );

  assert(
    complete
      .experimentalEvaluationAvailable,

    "Fresh complete snapshot supports experimental evaluation"
  );

  assert(
    complete.confidence ===
      "provisional",

    "Experimental identity confidence clearly labeled"
  );

  const missing =
    resolveBltiTradePlayers(
      selection,

      [
        "fictional-nfl-0",

        "missing-player",
      ]
    );

  assert(
    !missing.complete,

    "Missing traded player blocks evaluation"
  );

  assert(
    missing.players.length === 0,

    "Incomplete trade package not returned"
  );

  assert(
    missing.missingPlayerIds
      .includes("missing-player"),

    "Missing player explicitly identified"
  );

  assert(
    !missing.missingValuesSubstituted,

    "Missing player value never replaced with zero"
  );

  assert(
    !missing
      .experimentalEvaluationAvailable,

    "Incomplete trade cannot be evaluated"
  );

  const duplicate =
    resolveBltiTradePlayers(
      selection,

      [
        "fictional-nfl-0",

        "fictional-nfl-0",
      ]
    );

  assert(
    !duplicate.complete,

    "Duplicate traded player rejected"
  );

  assert(
    !resolveBltiTradePlayers(
      selection,

      []
    ).complete,

    "Empty player request rejected"
  );

  const unresolved =
    fixture();

  unresolved.dataset.players[0]
    .experimentalValue = null;

  unresolved.dataset.players[0]
    .components = null;

  unresolved.dataset.players[0]
    .status =
      "insufficient-performance";

  unresolved.dataset
    .valuedPlayers = 59;

  unresolved.dataset
    .unresolvedPlayers = 1;

  const unresolvedSelection =
    selectBltiValuationDataset(
      unresolved,

      [],

      CONTEXT
    );

  assert(
    unresolvedSelection.status === "live",

    "Valid dataset can contain unresolved players"
  );

  assert(
    !resolveBltiTradePlayers(
      unresolvedSelection,

      ["fictional-nfl-0"]
    ).complete,

    "Unresolved individual player blocked"
  );

  const staleSelection =
    selectBltiValuationDataset(
      null,

      [fixture("stored", 72)],

      CONTEXT
    );

  const staleTrade =
    resolveBltiTradePlayers(
      staleSelection,

      ["fictional-nfl-0"]
    );

  assert(
    staleTrade.complete,

    "Stale valuation remains available for reference"
  );

  assert(
    staleTrade.displayOnly,

    "Stale valuation restricted to display only"
  );

  assert(
    !staleTrade
      .experimentalEvaluationAvailable,

    "Stale valuation cannot produce experimental trade evaluation"
  );

  assert(
    staleTrade.confidence ===
      "degraded",

    "Stale valuation confidence downgraded"
  );

  const laggedSelection =
    selectBltiValuationDataset(
      null,

      [fixture("stored", 24, 11)],

      CONTEXT
    );

  assert(
    resolveBltiTradePlayers(
      laggedSelection,

      ["fictional-nfl-0"]
    ).displayOnly,

    "Statistically lagged fallback restricted to reference"
  );

  const alternative =
    fixture("stored", 24);

  const mixedSelection =
    selectBltiValuationDataset(
      unresolved,

      [alternative],

      CONTEXT
    );

  const mixedTrade =
    resolveBltiTradePlayers(
      mixedSelection,

      [
        "fictional-nfl-0",

        "fictional-nfl-1",
      ]
    );

  assert(
    !mixedTrade.complete &&
    !mixedTrade.mixedSnapshotsUsed,

    "Missing live player cannot be filled from another snapshot"
  );

  assert(
    complete.officialRulingsEnabled ===
      false,

    "Complete trade still cannot issue official rulings"
  );
}

async function runRecoveryTests() {
  console.log(
    "\n--- BLTI Provider Recovery Tests ---"
  );

  const stored =
    fixture("stored", 24);

  const outage =
    await resolveBltiValuationDataset(
      async () => {
        throw new Error(
          "Simulated provider outage"
        );
      },

      async () => [stored],

      CONTEXT
    );

  assert(
    outage.status === "fallback",

    "Provider outage triggers stored fallback"
  );

  assert(
    outage.issues.includes(
      "Live valuation provider failed."
    ),

    "Provider failure recorded"
  );

  const recovered =
    await resolveBltiValuationDataset(
      async () =>
        fixture("live", 2),

      async () => [stored],

      CONTEXT
    );

  assert(
    recovered.status === "live",

    "Recovered provider restores live valuation selection"
  );

  const storageOutage =
    await resolveBltiValuationDataset(
      async () =>
        fixture("live", 2),

      async () => {
        throw new Error(
          "Simulated storage outage"
        );
      },

      CONTEXT
    );

  assert(
    storageOutage.status === "live",

    "Storage outage does not block eligible live data"
  );

  assert(
    storageOutage.issues.includes(
      "Stored valuation retrieval failed."
    ),

    "Storage retrieval failure recorded"
  );

  const totalOutage =
    await resolveBltiValuationDataset(
      async () => {
        throw new Error(
          "Simulated live outage"
        );
      },

      async () => {
        throw new Error(
          "Simulated storage outage"
        );
      },

      CONTEXT
    );

  assert(
    totalOutage.status ===
      "unavailable",

    "Complete provider outage fails safely"
  );

  assert(
    !resolveBltiTradePlayers(
      totalOutage,

      ["fictional-nfl-0"]
    ).experimentalEvaluationAvailable,

    "Complete outage blocks trade evaluation"
  );

  assert(
    totalOutage
      .automaticStorageEnabled === false,

    "Recovery does not enable automatic storage"
  );

  assert(
    BLTI_FALLBACK_POLICY
      .officialRulingsEnabled === false,

    "Recovery cannot enable official rulings"
  );
}

async function main() {
  runFreshnessTests();

  runQualityTests();

  runSelectionTests();

  runTradeCoverageTests();

  await runRecoveryTests();

  console.log(
    "\n--- BLTI Fallback Summary ---"
  );

  console.log(
    JSON.stringify(
      {
        passedTests,

        fictionalFixturesOnly: true,

        freshMarketAgeHours:
          BLTI_FALLBACK_POLICY
            .freshMarketAgeHours,

        maximumFallbackAgeHours:
          BLTI_FALLBACK_POLICY
            .maximumFallbackAgeHours,

        maximumStatisticalWeekLag:
          BLTI_FALLBACK_POLICY
            .maximumStatisticalWeekLag,

        productionDataStored: false,

        databaseWrites: 0,

        officialRulingsEnabled: false,
      },

      null,

      2
    )
  );

  console.log(
    `\nSUCCESS: ${passedTests} BLTI fallback tests passed.`
  );
}

main().catch(error => {
  console.error(
    "\nBLTI fallback validation failed."
  );

  console.error(error);

  process.exitCode = 1;
});