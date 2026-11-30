import {
  BLTI_NORMALIZATION_POLICY,
  normalizeBltiValue,
  calculateBltiWeightedScore,
  calculateBltiConsistency,
  calculateReplacementBaseline,
  buildBltiValuations,
} from "../lib/blti-normalization";

import type {
  BltiComponents,
} from "../lib/blti-normalization";

import {
  fetchFantasyCalcMarketValues,
} from "../lib/fantasycalc-market-source";

import {
  fetchNflversePlayerWeeks,
} from "../lib/nflverse-player-source";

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

function runNormalizationTests() {
  console.log(
    "\n--- BLTI Normalization Tests ---"
  );

  assert(
    normalizeBltiValue(0, 100) === 0,
    "Zero value normalized correctly"
  );

  assert(
    normalizeBltiValue(50, 100) === 50,
    "Midpoint normalized correctly"
  );

  assert(
    normalizeBltiValue(100, 100) === 100,
    "Maximum normalized correctly"
  );

  assert(
    normalizeBltiValue(150, 100) === 100,
    "Upper normalization boundary enforced"
  );

  assert(
    normalizeBltiValue(-10, 100) === 0,
    "Lower normalization boundary enforced"
  );

  assert(
    normalizeBltiValue(0, 0) === 0,
    "Zero normalization baseline handled"
  );

  assert(
    normalizeBltiValue(1, 3) === 33.33,
    "Normalized value rounded correctly"
  );

  assertThrows(
    () =>
      normalizeBltiValue(
        Number.NaN,
        100
      ),
    "Invalid numeric value rejected"
  );

  assertThrows(
    () =>
      normalizeBltiValue(
        100,
        -1
      ),
    "Invalid normalization baseline rejected"
  );
}

function runWeightedFormulaTests() {
  console.log(
    "\n--- BLTI Weighted Formula Tests ---"
  );

  const totalWeight =
    Object.values(
      BLTI_NORMALIZATION_POLICY.weights
    ).reduce(
      (total, weight) =>
        total + weight,
      0
    );

  assert(
    Math.abs(totalWeight - 1) <
      0.000001,
    "All valuation weights total 100 percent"
  );

  const sample: BltiComponents = {
    market: 80,

    recentProduction: 90,

    seasonProduction: 70,

    positionalScarcity: 60,

    workload: 80,

    consistency: 50,
  };

  assert(
    calculateBltiWeightedScore(sample) ===
      77.5,
    "Weighted BLTI formula calculated correctly"
  );

  const perfect: BltiComponents = {
    market: 100,

    recentProduction: 100,

    seasonProduction: 100,

    positionalScarcity: 100,

    workload: 100,

    consistency: 100,
  };

  assert(
    calculateBltiWeightedScore(perfect) ===
      100,
    "Maximum BLTI score is 100"
  );

  const zero: BltiComponents = {
    market: 0,

    recentProduction: 0,

    seasonProduction: 0,

    positionalScarcity: 0,

    workload: 0,

    consistency: 0,
  };

  assert(
    calculateBltiWeightedScore(zero) === 0,
    "Minimum BLTI score is zero"
  );

  assert(
    calculateBltiWeightedScore({
      ...zero,

      market: 100,
    }) === 40,
    "Market component contributes 40 percent"
  );

  assert(
    calculateBltiWeightedScore({
      ...zero,

      recentProduction: 100,
    }) === 25,
    "Recent production contributes 25 percent"
  );

  assert(
    calculateBltiWeightedScore({
      ...zero,

      seasonProduction: 100,
    }) === 15,
    "Season production contributes 15 percent"
  );

  assert(
    calculateBltiWeightedScore({
      ...zero,

      positionalScarcity: 100,
    }) === 10,
    "Positional scarcity contributes 10 percent"
  );

  assert(
    calculateBltiWeightedScore({
      ...zero,

      workload: 100,
    }) === 5,
    "Workload contributes five percent"
  );

  assert(
    calculateBltiWeightedScore({
      ...zero,

      consistency: 100,
    }) === 5,
    "Consistency contributes five percent"
  );

  assertThrows(
    () =>
      calculateBltiWeightedScore({
        ...sample,

        market: 101,
      }),
    "Out-of-range component rejected"
  );

  assertThrows(
    () =>
      calculateBltiWeightedScore({
        ...sample,

        workload: Number.NaN,
      }),
    "Invalid component rejected"
  );
}

function runReplacementTests() {
  console.log(
    "\n--- Positional Replacement Tests ---"
  );

  const production = [
    10,
    25,
    15,
    20,
    5,
  ];

  assert(
    calculateReplacementBaseline(
      production,
      1
    ) === 25,
    "Highest production baseline identified"
  );

  assert(
    calculateReplacementBaseline(
      production,
      3
    ) === 15,
    "Replacement rank calculated correctly"
  );

  assert(
    calculateReplacementBaseline(
      production,
      5
    ) === 5,
    "Final available replacement rank calculated"
  );

  assert(
    calculateReplacementBaseline(
      production,
      6
    ) === null,
    "Insufficient replacement coverage blocked"
  );

  assert(
    calculateReplacementBaseline(
      [-1, -2, -3],
      2
    ) === 0,
    "Negative replacement baseline prevented"
  );

  assertThrows(
    () =>
      calculateReplacementBaseline(
        production,
        0
      ),
    "Invalid replacement rank rejected"
  );
}

function runConsistencyTests() {
  console.log(
    "\n--- Performance Consistency Tests ---"
  );

  assert(
    calculateBltiConsistency(
      20,
      0
    ) === 100,
    "Perfect consistency calculated"
  );

  assert(
    calculateBltiConsistency(
      20,
      20
    ) === 50,
    "High variance reduces consistency"
  );

  assert(
    calculateBltiConsistency(
      0,
      0
    ) === 0,
    "Zero production receives no consistency credit"
  );

  assert(
    calculateBltiConsistency(
      -5,
      10
    ) === 0,
    "Negative production receives no consistency credit"
  );

  assert(
    calculateBltiConsistency(
      20,
      5
    ) >
    calculateBltiConsistency(
      20,
      15
    ),
    "Lower variance improves consistency"
  );

  assertThrows(
    () =>
      calculateBltiConsistency(
        20,
        -1
      ),
    "Invalid standard deviation rejected"
  );
}

async function runLiveBltiTest() {
  console.log(
    "\n--- Live BLTI Valuation Test ---"
  );

  const season = Number(
    process.env.BLTI_TEST_SEASON ??
      new Date().getUTCFullYear()
  );

  const [
    market,
    nflverse,
  ] = await Promise.all([
    fetchFantasyCalcMarketValues(),

    fetchNflversePlayerWeeks(season),
  ]);

  const regularSeasonWeeks =
    nflverse.players
      .filter(
        player =>
          player.seasonType === "REG"
      )
      .map(
        player => player.week
      );

  const latestWeek = Math.max(
    0,
    ...regularSeasonWeeks
  );

  const throughWeek = Number(
    process.env.BLTI_TEST_WEEK ||
      latestWeek
  );

  assert(
    throughWeek >= 1 &&
    throughWeek <= latestWeek,
    "Available regular season cutoff identified"
  );

  const result =
    buildBltiValuations(
      market,
      nflverse.players,
      season,
      throughWeek
    );

  assert(
    result.marketQualityPassed,
    "Market data quality passed"
  );

  assert(
    result.valuedPlayers > 0,
    "Live experimental player valuations generated"
  );

  assert(
    result.valuedPlayers +
      result.unresolvedPlayers ===
      result.totalMarketPlayers,
    "Every market player accounted for"
  );

  const valued = result.players.filter(
    player =>
      player.experimentalValue !== null
  );

  assert(
    valued.every(
      player =>
        player.experimentalValue !== null &&
        player.experimentalValue >= 0 &&
        player.experimentalValue <= 100
    ),
    "All experimental values within valid boundaries"
  );

  assert(
    valued.every(
      player =>
        player.components !== null
    ),
    "Every valuation includes component breakdown"
  );

  assert(
    valued.every(
      player =>
        player.identityConfidence >=
          BLTI_NORMALIZATION_POLICY
            .minimumIdentityConfidence
    ),
    "Identity confidence requirement enforced"
  );

  assert(
    valued.every(
      player =>
        player.recordedGames >=
          BLTI_NORMALIZATION_POLICY
            .minimumRecordedGames
    ),
    "Minimum performance sample enforced"
  );

  assert(
    valued.every(
      player =>
        player.components !== null &&
        player.experimentalValue ===
          calculateBltiWeightedScore(
            player.components
          )
    ),
    "Live valuations reproduce weighted formula"
  );

  assert(
    valued.every(
      (player, index) =>
        index === 0 ||
        (
          valued[index - 1]
            .experimentalValue ?? 0
        ) >=
        (
          player.experimentalValue ?? 0
        )
    ),
    "Player valuations sorted correctly"
  );

  assert(
    result.players.every(
      player =>
        player.officialValue === null
    ),
    "Official player values remain unavailable"
  );

  assert(
    result.players.every(
      player =>
        player.readyForOfficialValuation === false
    ),
    "No player authorized for official valuation"
  );

  assert(
    result.officialRulingsEnabled === false,
    "Official trade rulings remain disabled"
  );

  assert(
    result.historicalCalibrationVerified === false,
    "Historical calibration requirement preserved"
  );

  assert(
    result.sourceAccessAuthorized === false &&
    result.retentionAuthorized === false,
    "Source authorization safeguards preserved"
  );

  assert(
    result.databaseWrites === 0,
    "No database modifications performed"
  );

  const staleMarket = {
    ...market,

    retrievedAt:
      new Date(
        Date.now() - 72 * 3600000
      ).toISOString(),
  };

  const staleResult =
    buildBltiValuations(
      staleMarket,
      nflverse.players,
      season,
      throughWeek
    );

  assert(
    staleResult.marketQualityPassed === false,
    "Stale market dataset rejected"
  );

  assert(
    staleResult.valuedPlayers === 0,
    "Stale market data cannot produce valuations"
  );

  console.log(
    "\n--- BLTI Valuation Summary ---"
  );

  console.log(
    JSON.stringify(
      {
        formulaVersion:
          result.formulaVersion,

        season,

        throughWeek,

        totalMarketPlayers:
          result.totalMarketPlayers,

        valuedPlayers:
          result.valuedPlayers,

        unresolvedPlayers:
          result.unresolvedPlayers,

        identityMatchRate:
          result.identityMatchRate,

        replacementBaselines:
          result.replacementBaselines,

        weights:
          result.weights,

        officialRulingsEnabled:
          result.officialRulingsEnabled,
      },
      null,
      2
    )
  );

  console.log(
    "\n--- Top 25 Experimental BLTI Values ---"
  );

  console.table(
    valued.slice(0, 25).map(
      player => ({
        player:
          player.playerName,

        position:
          player.position,

        team:
          player.team,

        blti:
          player.experimentalValue,

        market:
          player.components?.market,

        recent:
          player.components
            ?.recentProduction,

        season:
          player.components
            ?.seasonProduction,

        scarcity:
          player.components
            ?.positionalScarcity,

        workload:
          player.components?.workload,

        consistency:
          player.components?.consistency,
      })
    )
  );

  console.log(
    "\n--- Unresolved Player Sample ---"
  );

  console.table(
    result.players
      .filter(
        player =>
          player.experimentalValue === null
      )
      .slice(0, 20)
      .map(
        player => ({
          player:
            player.playerName,

          position:
            player.position,

          status:
            player.status,

          confidence:
            player.identityConfidence,

          recordedGames:
            player.recordedGames,
        })
      )
  );
}

async function main() {
  runNormalizationTests();

  runWeightedFormulaTests();

  runReplacementTests();

  runConsistencyTests();

  await runLiveBltiTest();

  console.log(
    `\nSUCCESS: ${passedTests} BLTI normalization and valuation tests passed.`
  );
}

main().catch(error => {
  console.error(
    "\nBLTI valuation integration failed."
  );

  console.error(error);

  process.exitCode = 1;
});