import {
  assessHistoricalTrade,
  calculateCalibrationMetrics,
  buildHistoricalCalibrationReport,
  BLTI_CALIBRATION_POLICY,
} from "../lib/blti-historical-calibration";

import type {
  HistoricalTradeCase,
  HistoricalTradePlayer,
  HistoricalTradeDecision,
} from "../lib/blti-historical-calibration";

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

function assertThrows(
  callback: () => unknown,
  message: string
) {
  let threw = false;

  try {
    callback();
  } catch {
    threw = true;
  }

  assert(
    threw,
    message
  );
}

function player(
  id: string,

  value: number,

  season = 2025,

  overrides:
    Partial<HistoricalTradePlayer> = {}
): HistoricalTradePlayer {
  return {
    playerId: id,

    playerName:
      `Fictional Player ${id}`,

    position: "RB",

    value,

    observedAt:
      `${season}-10-14T12:00:00Z`,

    availableAt:
      `${season}-10-14T13:00:00Z`,

    formulaVersion:
      "1.0-experimental",

    source:
      "fictional-test-fixture",

    historicalSnapshot: true,

    identityVerified: false,

    sourceAccessAuthorized: false,

    retentionAuthorized: false,

    fictional: true,

    ...overrides,
  };
}

function trade(
  id: string,

  valuesA: number[],

  valuesB: number[],

  decision:
    HistoricalTradeDecision | null,

  season = 2025
): HistoricalTradeCase {
  return {
    tradeId: id,

    season,

    tradedAt:
      `${season}-10-15T12:00:00Z`,

    teamA:
      "Fictional Team A",

    teamB:
      "Fictional Team B",

    sideA:
      valuesA.map(
        (value, index) =>
          player(
            `${id}-A-${index}`,
            value,
            season
          )
      ),

    sideB:
      valuesB.map(
        (value, index) =>
          player(
            `${id}-B-${index}`,
            value,
            season
          )
      ),

    commissionerDecision:
      decision,

    decisionVerified:
      decision !== null,

    decisionEvidence:
      decision !== null
        ? "Fictional expected decision for testing."
        : null,

    fictional: true,
  };
}

function runThresholdTests() {
  console.log(
    "\n--- Historical Trade Threshold Tests ---"
  );

  const equal =
    assessHistoricalTrade(
      trade(
        "equal",
        [75],
        [75],
        "ALLOW"
      )
    );

  assert(
    equal.gap === 0,
    "Equal trade produces zero gap"
  );

  assert(
    equal.predictedDecision === "ALLOW",
    "Equal trade allowed"
  );

  const boundary =
    assessHistoricalTrade(
      trade(
        "boundary",
        [90],
        [65],
        "ALLOW"
      )
    );

  assert(
    boundary.gap === 25,
    "Exact 25-point boundary calculated"
  );

  assert(
    boundary.predictedDecision === "ALLOW",
    "Exactly 25 points remains allowed"
  );

  const above =
    assessHistoricalTrade(
      trade(
        "above",
        [90],
        [64.99],
        "VETO"
      )
    );

  assert(
    above.gap === 25.01,
    "Above-threshold gap calculated"
  );

  assert(
    above.predictedDecision === "VETO",
    "25.01-point gap exceeds threshold"
  );

  const reversed =
    assessHistoricalTrade(
      trade(
        "reversed",
        [64.99],
        [90],
        "VETO"
      )
    );

  assert(
    reversed.gap === above.gap,
    "Trade evaluation is symmetric"
  );

  assert(
    reversed.signedGap === -25.01,
    "Signed trade gap preserves direction"
  );

  assert(
    BLTI_CALIBRATION_POLICY
      .maximumTradeGap === 25,
    "Official threshold remains unchanged"
  );
}

function runPackageTests() {
  console.log(
    "\n--- Historical Package Tests ---"
  );

  const packageTrade =
    assessHistoricalTrade(
      trade(
        "package",
        [70, 30],
        [90],
        "ALLOW"
      )
    );

  assert(
    packageTrade.rawA === 100,
    "Raw package value calculated"
  );

  assert(
    packageTrade.discountA === 6,
    "Surplus player discount applied"
  );

  assert(
    packageTrade.adjustedA === 94,
    "Adjusted package value calculated"
  );

  assert(
    packageTrade.adjustedB === 90,
    "Single-player package unchanged"
  );

  assert(
    packageTrade.gap === 4,
    "Uneven package separation calculated"
  );

  const threeForOne =
    assessHistoricalTrade(
      trade(
        "three-for-one",
        [60, 40, 20],
        [100],
        "ALLOW"
      )
    );

  assert(
    threeForOne.adjustedA === 108,
    "Three-for-one discount calculated"
  );

  assert(
    threeForOne.gap === 8,
    "Three-for-one separation calculated"
  );

  const invalid =
    assessHistoricalTrade(
      trade(
        "invalid-size",
        [50, 40, 30, 20],
        [90],
        null
      )
    );

  assert(
    invalid.gap === null,
    "Unsupported package size rejected"
  );
}

function runHistoricalSafetyTests() {
  console.log(
    "\n--- Historical Evidence Safety Tests ---"
  );

  const future =
    trade(
      "future",
      [80],
      [70],
      "ALLOW"
    );

  future.sideA[0].observedAt =
    "2025-10-16T12:00:00Z";

  future.sideA[0].availableAt =
    "2025-10-16T13:00:00Z";

  const futureResult =
    assessHistoricalTrade(future);

  assert(
    futureResult.gap === null,
    "Future valuation information blocked"
  );

  assert(
    futureResult.issues.some(
      issue =>
        issue.includes(
          "future information"
        )
    ),
    "Future-information violation reported"
  );

  const delayed =
    trade(
      "delayed",
      [80],
      [70],
      "ALLOW"
    );

  delayed.sideA[0].availableAt =
    "2025-10-16T13:00:00Z";

  assert(
    assessHistoricalTrade(delayed)
      .gap === null,
    "Information published after trade blocked"
  );

  const stale =
    trade(
      "stale",
      [80],
      [70],
      "ALLOW"
    );

  stale.sideA[0].observedAt =
    "2025-09-01T12:00:00Z";

  stale.sideA[0].availableAt =
    "2025-09-01T13:00:00Z";

  assert(
    assessHistoricalTrade(stale)
      .gap === null,
    "Outdated historical snapshot rejected"
  );

  const current =
    trade(
      "current",
      [80],
      [70],
      "ALLOW"
    );

  current.sideA[0].historicalSnapshot =
    false;

  assert(
    assessHistoricalTrade(current)
      .gap === null,
    "Current market data cannot substitute for historical snapshots"
  );

  const duplicate =
    trade(
      "duplicate",
      [80],
      [70],
      "ALLOW"
    );

  duplicate.sideB[0].playerId =
    duplicate.sideA[0].playerId;

  assert(
    assessHistoricalTrade(duplicate)
      .gap === null,
    "Duplicate traded player rejected"
  );

  const mixedFormula =
    trade(
      "mixed-formula",
      [80],
      [70],
      "ALLOW"
    );

  mixedFormula.sideB[0].formulaVersion =
    "different-formula";

  assert(
    assessHistoricalTrade(mixedFormula)
      .gap === null,
    "Incompatible valuation formulas rejected"
  );

  const invalidValue =
    trade(
      "invalid-value",
      [101],
      [70],
      "ALLOW"
    );

  assert(
    assessHistoricalTrade(invalidValue)
      .gap === null,
    "Invalid historical player value rejected"
  );

  const missingDecision =
    assessHistoricalTrade(
      trade(
        "missing-decision",
        [80],
        [70],
        null
      )
    );

  assert(
    missingDecision.gap === 10,
    "Unlabeled trade can still be simulated"
  );

  assert(
    missingDecision
      .eligibleForCalibration === false,
    "Missing decision excluded from calibration"
  );

  assert(
    missingDecision
      .eligibleForSimulation === false,
    "Missing decision excluded from accuracy metrics"
  );

  const fictional =
    assessHistoricalTrade(
      trade(
        "fictional",
        [80],
        [70],
        "ALLOW"
      )
    );

  assert(
    fictional.eligibleForSimulation,
    "Fictional test example available for simulation"
  );

  assert(
    fictional.eligibleForCalibration === false,
    "Fictional evidence excluded from historical calibration"
  );

  const unverified =
    trade(
      "unverified",
      [80],
      [70],
      "ALLOW"
    );

  unverified.fictional = false;

  for (const player of [
    ...unverified.sideA,
    ...unverified.sideB,
  ]) {
    player.fictional = false;
  }

  const unverifiedResult =
    assessHistoricalTrade(
      unverified
    );

  assert(
    unverifiedResult.gap === null,
    "Unverified historical source blocked"
  );

  assert(
    unverifiedResult
      .eligibleForCalibration === false,
    "Unauthorized evidence excluded"
  );

  const mixedEvidence =
    trade(
      "mixed-evidence",
      [80],
      [70],
      "ALLOW"
    );

  mixedEvidence.sideA[0].fictional =
    false;

  assert(
    assessHistoricalTrade(mixedEvidence)
      .gap === null,
    "Mixed fictional and historical evidence rejected"
  );

  const missingEvidence =
    trade(
      "missing-evidence",
      [80],
      [70],
      "ALLOW"
    );

  missingEvidence.decisionEvidence =
    null;

  assert(
    assessHistoricalTrade(missingEvidence)
      .decisionAgreement === null,
    "Unsupported decision label excluded"
  );
}

function runMetricTests() {
  console.log(
    "\n--- Calibration Metric Tests ---"
  );

  const examples = [
    trade(
      "correct-allow",
      [80],
      [70],
      "ALLOW"
    ),

    trade(
      "correct-veto",
      [95],
      [50],
      "VETO"
    ),

    trade(
      "incorrect-allow",
      [80],
      [70],
      "VETO"
    ),

    trade(
      "incorrect-veto",
      [95],
      [50],
      "ALLOW"
    ),
  ];

  const assessments =
    examples.map(
      assessHistoricalTrade
    );

  const metrics =
    calculateCalibrationMetrics(
      assessments,
      25,
      true
    );

  assert(
    metrics.totalTrades === 4,
    "All labeled simulation trades counted"
  );

  assert(
    metrics.correctlyAllowed === 1,
    "Correct allow classification counted"
  );

  assert(
    metrics.correctlyVetoed === 1,
    "Correct veto classification counted"
  );

  assert(
    metrics.incorrectlyAllowed === 1,
    "Incorrect allow classification counted"
  );

  assert(
    metrics.incorrectlyVetoed === 1,
    "Incorrect veto classification counted"
  );

  assert(
    metrics.accuracy === 50,
    "Overall agreement calculated"
  );

  assert(
    metrics.allowAccuracy === 50,
    "Allow agreement calculated"
  );

  assert(
    metrics.vetoAccuracy === 50,
    "Veto agreement calculated"
  );

  assert(
    metrics.balancedAccuracy === 50,
    "Balanced agreement calculated"
  );

  const historical =
    calculateCalibrationMetrics(
      assessments
    );

  assert(
    historical.totalTrades === 0,
    "Fictional examples excluded from real metrics"
  );

  assert(
    historical.accuracy === null,
    "Historical accuracy not invented"
  );

  assertThrows(
    () =>
      calculateCalibrationMetrics(
        assessments,
        -1
      ),
    "Invalid threshold rejected"
  );
}

function runReportTests() {
  console.log(
    "\n--- Historical Calibration Report Tests ---"
  );

  const examples = [
    trade(
      "season-2022",
      [80],
      [70],
      "ALLOW",
      2022
    ),

    trade(
      "season-2023",
      [80],
      [70],
      "ALLOW",
      2023
    ),

    trade(
      "season-2024",
      [95],
      [50],
      "VETO",
      2024
    ),

    trade(
      "season-2025",
      [85],
      [75],
      "ALLOW",
      2025
    ),

    trade(
      "season-2026",
      [80],
      [70],
      "ALLOW",
      2026
    ),
  ];

  const report =
    buildHistoricalCalibrationReport(
      examples,
      2026
    );

  assert(
    report.earliestSeason === 2023,
    "Three-season historical window calculated"
  );

  assert(
    report.latestSeason === 2025,
    "Most recent completed season identified"
  );

  assert(
    report.includedTrades === 3,
    "Correct historical seasons included"
  );

  assert(
    report.excludedSeasonTrades === 2,
    "Out-of-window seasons excluded"
  );

  assert(
    report.fictionalTrades === 3,
    "Fictional examples identified"
  );

  assert(
    report.eligibleHistoricalTrades === 0,
    "No fictional trades counted as historical evidence"
  );

  assert(
    report.calibrationTrades === 0,
    "Calibration sample remains unverified"
  );

  assert(
    report.validationTrades === 0,
    "Independent validation sample remains unverified"
  );

  assert(
    report.sufficientCalibration === false,
    "Minimum calibration requirement enforced"
  );

  assert(
    report.sufficientValidation === false,
    "Minimum validation requirement enforced"
  );

  assert(
    report.candidateThreshold === null,
    "Threshold recommendation blocked without evidence"
  );

  assert(
    report.officialThreshold === 25,
    "League threshold preserved"
  );

  assert(
    report.thresholdUnchanged,
    "Calibration cannot change league threshold"
  );

  assert(
    report.automaticThresholdChanges === false,
    "Automatic rule changes disabled"
  );

  assert(
    report.historicalCalibrationVerified === false,
    "Historical calibration not falsely verified"
  );

  assert(
    report.officialRulingsEnabled === false,
    "Official trade rulings remain disabled"
  );

  assert(
    report.readyForCommissionerReview === false,
    "Insufficient evidence blocks calibration review"
  );

  assert(
    report.databaseWrites === 0,
    "Calibration performs no database writes"
  );

  assert(
    report.simulationMetrics.accuracy === 100,
    "Fictional simulation results calculated separately"
  );

  assertThrows(
    () =>
      buildHistoricalCalibrationReport(
        [
          examples[0],
          examples[0],
        ],
        2026
      ),
    "Duplicate historical trade records rejected"
  );

  const empty =
    buildHistoricalCalibrationReport(
      [],
      2026
    );

  assert(
    empty.calibrationMetrics.accuracy === null,
    "Empty historical dataset does not invent accuracy"
  );

  assert(
    empty.officialRulingsEnabled === false,
    "Empty dataset cannot enable official rulings"
  );

  console.log(
    "\n--- Calibration Summary ---"
  );

  console.log(
    JSON.stringify(
      {
        historicalWindow: [
          report.earliestSeason,
          report.latestSeason,
        ],

        verifiedHistoricalTrades:
          report.eligibleHistoricalTrades,

        calibrationTrades:
          report.calibrationTrades,

        validationTrades:
          report.validationTrades,

        fictionalTrades:
          report.fictionalTrades,

        simulationAccuracy:
          report.simulationMetrics.accuracy,

        historicalAccuracy:
          report.calibrationMetrics.accuracy,

        candidateThreshold:
          report.candidateThreshold,

        officialThreshold:
          report.officialThreshold,

        historicalCalibrationVerified:
          report.historicalCalibrationVerified,

        officialRulingsEnabled:
          report.officialRulingsEnabled,
      },
      null,
      2
    )
  );
}

function main() {
  runThresholdTests();

  runPackageTests();

  runHistoricalSafetyTests();

  runMetricTests();

  runReportTests();

  console.log(
    `\nSUCCESS: ${passedTests} historical calibration tests passed.`
  );
}

try {
  main();
} catch (error) {
  console.error(
    "\nHistorical calibration tests failed."
  );

  console.error(error);

  process.exitCode = 1;
}