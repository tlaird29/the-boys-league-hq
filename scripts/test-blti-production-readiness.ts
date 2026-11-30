import assert from "node:assert/strict";

import {
  TRADE_RULES,
  calculatePackageValue,
  meetsTradeThreshold,
} from "../lib/trade-engine";

import {
  BLTI_NORMALIZATION_POLICY,
  calculateBltiWeightedScore,
} from "../lib/blti-normalization";

import {
  BLTI_FALLBACK_POLICY,
  selectBltiValuationDataset,
} from "../lib/blti-valuation-fallback";

import type {
  BltiFallbackCandidate,
} from "../lib/blti-valuation-fallback";

import {
  BLTI_REFRESH_POLICY,
  isBltiRefreshEnabled,
} from "../lib/blti-valuation-refresh";

import {
  BLTI_STORAGE_POLICY,
} from "../lib/blti-valuation-storage";

import {
  BLTI_TRADE_POLICY,
  evaluateExperimentalBltiTrade,
} from "../lib/blti-trade-evaluator";

import {
  BLTI_PRODUCTION_POLICY,
  BLTI_CURRENT_READINESS,
  assessBltiProductionReadiness,
} from "../lib/blti-production-readiness";

import type {
  BltiReadinessEvidence,
} from "../lib/blti-production-readiness";

import {
  GET,
} from "../app/api/trade-hub/blti/status/route";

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

function hoursAgo(
  hours: number
) {
  return new Date(
    NOW.getTime() -
    hours * 3600000
  ).toISOString();
}

function fixture(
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

  const values = [
    100,
    0,
    90,
    65,
    64.99,
    65.01,
    20,
    40,
    50,
    50,
    75,
    25,
  ];

  const players = Array.from(
    { length: 60 },
    (_, index) => {
      const value =
        values[index] ?? 50;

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

        season,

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

  return {
    origin: "live",

    authorizationEvidence:
      "Fictional authorization for isolated tests only.",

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

function playerId(
  index: number
) {
  return `fictional-nfl-${index}`;
}

function runLeagueRuleTests() {
  console.log(
    "\n--- League Rule Consistency ---"
  );

  check(
    TRADE_RULES.leagueSize === 10,
    "Ten-team league"
  );

  check(
    TRADE_RULES.format === "redraft",
    "Redraft format"
  );

  check(
    TRADE_RULES.receptionPoints === 1,
    "Full PPR scoring"
  );

  check(
    TRADE_RULES.passingTouchdownPoints === 6,
    "Six-point passing touchdowns"
  );

  check(
    TRADE_RULES.maximumGap === 25,
    "25-point separation threshold"
  );

  check(
    TRADE_RULES.maximumPlayersPerSide === 3,
    "Three-player maximum per side"
  );

  check(
    TRADE_RULES.surplusPlayerDiscount === 0.20,
    "20% surplus player discount"
  );

  check(
    BLTI_TRADE_POLICY.maximumGap ===
      TRADE_RULES.maximumGap,
    "BLTI and existing trade thresholds match"
  );

  check(
    BLTI_TRADE_POLICY.maximumPlayersPerSide ===
      TRADE_RULES.maximumPlayersPerSide,
    "BLTI and existing package limits match"
  );

  check(
    BLTI_TRADE_POLICY.surplusPlayerDiscount ===
      TRADE_RULES.surplusPlayerDiscount,
    "BLTI and existing package discounts match"
  );

  check(
    BLTI_NORMALIZATION_POLICY.leagueSize ===
      TRADE_RULES.leagueSize,
    "Valuation and trade league sizes match"
  );

  check(
    BLTI_NORMALIZATION_POLICY.format ===
      TRADE_RULES.format,
    "Valuation and trade formats match"
  );

  check(
    meetsTradeThreshold(0),
    "Equal-value trade within threshold"
  );

  check(
    meetsTradeThreshold(24.99),
    "24.99-point gap within threshold"
  );

  check(
    meetsTradeThreshold(25),
    "Exact 25-point gap within threshold"
  );

  check(
    !meetsTradeThreshold(25.01),
    "25.01-point gap outside threshold"
  );

  check(
    !meetsTradeThreshold(100),
    "Extreme separation outside threshold"
  );

  check(
    !meetsTradeThreshold(-1),
    "Negative separation rejected"
  );

  check(
    !meetsTradeThreshold(NaN),
    "Invalid numeric separation rejected"
  );

  check(
    !meetsTradeThreshold(Infinity),
    "Infinite separation rejected"
  );
}

function runPackageTests() {
  console.log(
    "\n--- Package Adjustment Accuracy ---"
  );

  const one =
    calculatePackageValue(
      [90],
      1
    );

  check(
    one.raw === 90 &&
    one.adjusted === 90 &&
    one.discount === 0,
    "One-for-one package has no discount"
  );

  const two =
    calculatePackageValue(
      [65, 20],
      1
    );

  check(
    two.raw === 85 &&
    two.adjusted === 81 &&
    two.discount === 4,
    "Two-for-one surplus adjustment"
  );

  const three =
    calculatePackageValue(
      [90, 40, 20],
      1
    );

  check(
    three.raw === 150 &&
    three.adjusted === 138 &&
    three.discount === 12,
    "Three-for-one surplus adjustment"
  );

  const threeForTwo =
    calculatePackageValue(
      [90, 40, 20],
      2
    );

  check(
    threeForTwo.raw === 150 &&
    threeForTwo.adjusted === 146 &&
    threeForTwo.discount === 4,
    "Three-for-two surplus adjustment"
  );

  const equalPackage =
    calculatePackageValue(
      [90, 40, 20],
      3
    );

  check(
    equalPackage.raw === 150 &&
    equalPackage.adjusted === 150 &&
    equalPackage.discount === 0,
    "Three-for-three package has no discount"
  );

  const reordered =
    calculatePackageValue(
      [20, 90, 40],
      1
    );

  check(
    reordered.adjusted === three.adjusted,
    "Package calculation independent of player order"
  );

  const fractional =
    calculatePackageValue(
      [65.25, 20.25],
      1
    );

  check(
    fractional.raw === 85.50 &&
    fractional.discount === 4.05 &&
    fractional.adjusted === 81.45,
    "Fractional package values remain accurate"
  );

  assert.throws(
    () =>
      calculatePackageValue(
        [NaN],
        1
      )
  );

  passed++;

  console.log(
    "PASS: Invalid package value rejected"
  );

  assert.throws(
    () =>
      calculatePackageValue(
        [-10],
        1
      )
  );

  passed++;

  console.log(
    "PASS: Negative package value rejected"
  );

  assert.throws(
    () =>
      calculatePackageValue(
        [],
        1
      )
  );

  passed++;

  console.log(
    "PASS: Empty package rejected"
  );
}

function runExperimentalTradeTests() {
  console.log(
    "\n--- Experimental Trade Accuracy ---"
  );

  const selection =
    selectBltiValuationDataset(
      fixture(),
      [],
      CONTEXT
    );

  check(
    selection.status === "live",
    "Eligible fictional valuation selected"
  );

  function evaluate(
    a: number[],
    b: number[]
  ) {
    return evaluateExperimentalBltiTrade(
      selection,
      {
        a: a.map(playerId),
        b: b.map(playerId),
      }
    );
  }

  const equal =
    evaluate([8], [9]);

  check(
    equal.assessment?.gap === 0 &&
    equal.assessment.withinThreshold,
    "Equal-value experimental trade"
  );

  const boundary =
    evaluate([2], [3]);

  check(
    boundary.assessment?.gap === 25 &&
    boundary.assessment.withinThreshold,
    "Exact experimental 25-point boundary"
  );

  const above =
    evaluate([2], [4]);

  check(
    above.assessment?.gap === 25.01 &&
    !above.assessment.withinThreshold,
    "Experimental 25.01-point boundary"
  );

  const below =
    evaluate([2], [5]);

  check(
    below.assessment?.gap === 24.99 &&
    below.assessment.withinThreshold,
    "Experimental 24.99-point boundary"
  );

  const extreme =
    evaluate([0], [1]);

  check(
    extreme.assessment?.gap === 100 &&
    !extreme.assessment.withinThreshold,
    "Extreme one-sided trade identified"
  );

  const reverse =
    evaluate([1], [0]);

  check(
    reverse.assessment?.gap === 100 &&
    reverse.assessment.higherValueSide === "B",
    "Reverse extreme trade identified"
  );

  const uneven =
    evaluate([3, 6], [2]);

  check(
    uneven.assessment?.rawA === 85 &&
    uneven.assessment.adjustedA === 81 &&
    uneven.assessment.packageDiscountA === 4 &&
    uneven.assessment.gap === 9,
    "Experimental uneven package calculation"
  );

  const swapped =
    evaluate([2], [3, 6]);

  check(
    swapped.assessment?.gap ===
      uneven.assessment?.gap,
    "Trade separation symmetric between teams"
  );

  check(
    swapped.assessment?.signedGap ===
      -(uneven.assessment?.signedGap ?? 0),
    "Signed separation reverses correctly"
  );

  const reordered =
    evaluate([6, 3], [2]);

  check(
    reordered.assessment?.gap ===
      uneven.assessment?.gap,
    "Trade player order does not affect result"
  );

  const overloaded =
    evaluate(
      [0, 2, 3, 6],
      [7]
    );

  check(
    overloaded.status === "unavailable" &&
    overloaded.assessment === null,
    "More than three players per side blocked"
  );

  const duplicate =
    evaluate([0], [0]);

  check(
    duplicate.status === "unavailable",
    "Same player on both sides blocked"
  );

  const duplicatePackage =
    evaluate([0, 0], [2]);

  check(
    duplicatePackage.status === "unavailable",
    "Duplicate player within package blocked"
  );

  const missing =
    evaluate([0], [999]);

  check(
    missing.status === "unavailable" &&
    missing.assessment === null &&
    missing.players.length === 0,
    "Missing player blocks entire trade"
  );

  const empty =
    evaluate([], [0]);

  check(
    empty.status === "unavailable",
    "Empty trade side blocked"
  );

  check(
    boundary.officialRuling === null &&
    boundary.officialRulingsEnabled === false,
    "Within-threshold trade cannot issue official approval"
  );

  check(
    extreme.officialRuling === null &&
    extreme.officialRulingsEnabled === false,
    "Outside-threshold trade cannot issue official veto"
  );

  check(
    boundary.assessment?.lineupCorrection === null &&
    boundary.rosterAnalysisAvailable === false,
    "Unverified projections cannot affect BLTI separation"
  );

  check(
    boundary.assessment?.goodFaithRecommendation ===
      "manual-review-required",
    "Experimental Good Faith requires manual review"
  );
}

function runDataProtectionTests() {
  console.log(
    "\n--- Data Protection Regression ---"
  );

  function evaluate(
    candidate: BltiFallbackCandidate
  ) {
    const selection =
      selectBltiValuationDataset(
        candidate.origin === "live"
          ? candidate
          : null,

        candidate.origin === "stored"
          ? [candidate]
          : [],

        CONTEXT
      );

    return evaluateExperimentalBltiTrade(
      selection,
      {
        a: [playerId(2)],
        b: [playerId(3)],
      }
    );
  }

  const unauthorized =
    fixture();

  unauthorized.dataset
    .sourceAccessAuthorized = false;

  check(
    evaluate(unauthorized).status ===
      "unavailable",
    "Unauthorized source cannot evaluate trade"
  );

  const missingEvidence =
    fixture();

  missingEvidence.authorizationEvidence =
    null;

  check(
    evaluate(missingEvidence).status ===
      "unavailable",
    "Missing authorization evidence blocks trade"
  );

  const stale =
    fixture(72);

  stale.origin = "stored";

  check(
    evaluate(stale).status ===
      "unavailable",
    "Stale stored values cannot evaluate trade"
  );

  const expired =
    fixture(169);

  expired.origin = "stored";

  check(
    evaluate(expired).status ===
      "unavailable",
    "Expired snapshot cannot evaluate trade"
  );

  const lagged =
    fixture(2, 11);

  lagged.origin = "stored";

  check(
    evaluate(lagged).status ===
      "unavailable",
    "Statistically lagged snapshot cannot evaluate trade"
  );

  const crossSeason =
    fixture(2, 12, 2025);

  check(
    evaluate(crossSeason).status ===
      "unavailable",
    "Previous-season values cannot evaluate trade"
  );

  const lowConfidence =
    fixture();

  lowConfidence.dataset.players[2]
    .identityConfidence = 85;

  check(
    evaluate(lowConfidence).status ===
      "unavailable",
    "Low-confidence identity blocks trade"
  );

  const insufficientGames =
    fixture();

  insufficientGames.dataset.players[2]
    .recordedGames = 2;

  check(
    evaluate(insufficientGames).status ===
      "unavailable",
    "Insufficient performance history blocks trade"
  );

  const qualityFailure =
    fixture();

  qualityFailure.dataset
    .marketQualityPassed = false;

  check(
    evaluate(qualityFailure).status ===
      "unavailable",
    "Failed market quality blocks trade"
  );

  const unauthorizedRetention =
    fixture();

  unauthorizedRetention.origin =
    "stored";

  unauthorizedRetention.dataset
    .retentionAuthorized = false;

  check(
    evaluate(unauthorizedRetention).status ===
      "unavailable",
    "Unauthorized stored data blocks trade"
  );

  const unresolved =
    fixture();

  unresolved.dataset.players[2]
    .experimentalValue = null;

  unresolved.dataset.players[2]
    .components = null;

  unresolved.dataset.players[2]
    .status = "insufficient-performance";

  unresolved.dataset.valuedPlayers = 59;

  unresolved.dataset.unresolvedPlayers = 1;

  check(
    evaluate(unresolved).status ===
      "unavailable",
    "Unresolved player cannot be substituted"
  );
}

function runProductionPolicyTests() {
  console.log(
    "\n--- Production Activation Safeguards ---"
  );

  const current =
    assessBltiProductionReadiness();

  check(
    current.status === "blocked",
    "Production readiness defaults to blocked"
  );

  check(
    current.totalRequirements === 16,
    "All sixteen readiness requirements included"
  );

  check(
    current.verifiedRequirementCount === 0,
    "No unverified evidence treated as verified"
  );

  check(
    current.pendingRequirementCount === 16,
    "All unverified requirements remain pending"
  );

  check(
    current.productionActivationAllowed === false,
    "Production activation disabled"
  );

  check(
    current.automaticStorageAllowed === false,
    "Automatic storage disabled"
  );

  check(
    current.officialRulingsAllowed === false,
    "Official rulings disabled"
  );

  const partial =
    assessBltiProductionReadiness({
      infrastructureTestsPassed: true,
    });

  check(
    partial.verifiedRequirementCount === 1 &&
    partial.pendingRequirementCount === 15,
    "Infrastructure tests alone cannot activate production"
  );

  const allVerified =
    Object.fromEntries(
      Object.keys(
        BLTI_CURRENT_READINESS
      ).map(key => [key, true])
    ) as BltiReadinessEvidence;

  const hypothetical =
    assessBltiProductionReadiness(
      allVerified
    );

  check(
    hypothetical.allRequirementsVerified,
    "Hypothetical complete evidence recognized"
  );

  check(
    hypothetical.productionActivationAllowed === false,
    "Complete hypothetical evidence cannot override policy"
  );

  check(
    hypothetical.officialRulingsAllowed === false,
    "Complete hypothetical evidence cannot enable rulings"
  );

  check(
    hypothetical.databaseWrites === 0,
    "Readiness assessment performs no database writes"
  );

  check(
    BLTI_PRODUCTION_POLICY
      .productionActivationEnabled === false,
    "Central production policy remains disabled"
  );

  check(
    BLTI_NORMALIZATION_POLICY
      .officialRulingsEnabled === false,
    "Normalization cannot issue official rulings"
  );

  check(
    BLTI_FALLBACK_POLICY
      .officialRulingsEnabled === false,
    "Fallback cannot issue official rulings"
  );

  check(
    BLTI_REFRESH_POLICY
      .officialRulingsEnabled === false,
    "Refresh cannot issue official rulings"
  );

  check(
    BLTI_STORAGE_POLICY
      .automaticWritesEnabled === false,
    "Storage writes remain disabled"
  );

  check(
    BLTI_TRADE_POLICY
      .officialRulingsEnabled === false,
    "Experimental evaluator cannot issue official rulings"
  );

  check(
    !isBltiRefreshEnabled(undefined),
    "Missing refresh configuration defaults to disabled"
  );

  check(
    !isBltiRefreshEnabled("false"),
    "False refresh configuration remains disabled"
  );

  check(
    !isBltiRefreshEnabled("TRUE"),
    "Invalid refresh configuration rejected"
  );
}

async function runGatewayTests() {
  console.log(
    "\n--- Production Gateway Consistency ---"
  );

  const response =
    await GET();

  const body =
    await response.json();

  check(
    response.status === 200 &&
    body.success === true,
    "BLTI gateway responds successfully"
  );

  check(
    body.availability === "unavailable",
    "Production gateway does not advertise live valuations"
  );

  check(
    body.snapshot === null,
    "No production snapshot exposed"
  );

  check(
    body.formulaVersion ===
      BLTI_NORMALIZATION_POLICY.version,
    "Gateway formula version matches valuation engine"
  );

  check(
    body.tradePolicyVersion ===
      BLTI_TRADE_POLICY.version,
    "Gateway trade policy matches evaluator"
  );

  check(
    body.league.teams ===
      TRADE_RULES.leagueSize &&
    body.league.format ===
      TRADE_RULES.format,
    "Gateway league configuration matches trade engine"
  );

  check(
    body.league.receptionPoints ===
      TRADE_RULES.receptionPoints &&
    body.league.passingTouchdownPoints ===
      TRADE_RULES.passingTouchdownPoints,
    "Gateway scoring configuration matches trade engine"
  );

  check(
    body.league.maximumTradeGap ===
      TRADE_RULES.maximumGap,
    "Gateway threshold matches trade engine"
  );

  check(
    body.league.maximumPlayersPerSide ===
      TRADE_RULES.maximumPlayersPerSide,
    "Gateway package limits match trade engine"
  );

  check(
    body.league.surplusPlayerDiscount ===
      TRADE_RULES.surplusPlayerDiscount,
    "Gateway package discount matches trade engine"
  );

  check(
    body.freshnessPolicy.freshMarketAgeHours ===
      BLTI_FALLBACK_POLICY.freshMarketAgeHours,
    "Gateway freshness limit matches fallback policy"
  );

  check(
    body.freshnessPolicy.maximumFallbackAgeHours ===
      BLTI_FALLBACK_POLICY.maximumFallbackAgeHours,
    "Gateway expiration limit matches fallback policy"
  );

  check(
    body.freshnessPolicy.maximumStatisticalWeekLag ===
      BLTI_FALLBACK_POLICY.maximumStatisticalWeekLag,
    "Gateway statistical lag matches fallback policy"
  );

  check(
    body.infrastructure.refreshSchedule ===
      BLTI_REFRESH_POLICY.schedule,
    "Gateway refresh schedule matches refresh engine"
  );

  check(
    body.infrastructure.refreshEnabled === false,
    "Scheduled production refresh remains disabled"
  );

  check(
    body.infrastructure.automaticStorageEnabled === false,
    "Gateway reports automatic storage disabled"
  );

  check(
    body.production.sourceAccessAuthorized === false,
    "Gateway does not claim verified provider authorization"
  );

  check(
    body.production.retentionAuthorized === false,
    "Gateway does not claim verified retention authorization"
  );

  check(
    body.production.historicalCalibrationVerified === false,
    "Gateway does not claim completed historical calibration"
  );

  check(
    body.production.liveValuationsAvailable === false,
    "Gateway blocks live valuations"
  );

  check(
    body.production.experimentalEvaluationAvailable === false,
    "Gateway blocks production experimental evaluation"
  );

  check(
    body.production.officialRulingsEnabled === false,
    "Gateway blocks official rulings"
  );

  check(
    response.headers
      .get("Cache-Control")
      ?.includes("no-store") === true,
    "Gateway status is not cached"
  );
}

async function main() {
  runLeagueRuleTests();

  runPackageTests();

  runExperimentalTradeTests();

  runDataProtectionTests();

  runProductionPolicyTests();

  await runGatewayTests();

  console.log(
    "\n--- FINAL BLTI READINESS REPORT ---"
  );

  const readiness =
    assessBltiProductionReadiness({
      infrastructureTestsPassed: true,
    });

  console.log(
    JSON.stringify(
      {
        finalReadinessTestsPassed: passed,

        fictionalFixturesOnly: true,

        externalProviderRequests: 0,

        databaseWrites: 0,

        productionActivationAllowed:
          readiness.productionActivationAllowed,

        officialRulingsAllowed:
          readiness.officialRulingsAllowed,

        verifiedRequirements:
          readiness.verifiedRequirementCount,

        pendingRequirements:
          readiness.pendingRequirementCount,

        blockers:
          readiness.blockers,
      },
      null,
      2
    )
  );

  console.log(
    `\nSUCCESS: ${passed} final BLTI readiness tests passed.`
  );

  console.log(
    "PRODUCTION STATUS: BLOCKED PENDING VERIFICATION."
  );
}

main().catch(error => {
  console.error(
    "\nFinal BLTI readiness validation failed."
  );

  console.error(error);

  process.exitCode = 1;
});