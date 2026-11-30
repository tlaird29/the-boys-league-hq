import {
  buildFantasyCalcMarketUrl,
  fetchFantasyCalcMarketValues,
  parseFantasyCalcMarketData,
} from "../lib/fantasycalc-market-source";

import {
  evaluateMarketDataQuality,
  assertMarketDataQuality,
} from "../lib/trade-market-quality";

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

  console.log(`PASS: ${message}`);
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

  assert(threw, message);
}

function runParserTests() {
  console.log(
    "\n--- FantasyCalc Parser Tests ---"
  );

  const retrievedAt =
    new Date().toISOString();

  const sample = [
    {
      player: {
        id: 1,
        name: "Sample Quarterback",
        position: "QB",
        maybeTeam: "BUF",
        sleeperId: "1001",
        espnId: "2001",
      },
      value: 5000,
      overallRank: 1,
      positionRank: 1,
      trend30Day: 100,
    },
    {
      player: {
        id: 2,
        name: "Sample Running Back",
        position: "RB",
        maybeTeam: "BAL",
      },
      value: 4500,
      overallRank: 2,
      positionRank: 1,
    },
    {
      player: {
        id: 3,
        name: "Sample Wide Receiver",
        position: "WR",
      },
      value: 4000,
    },
    {
      player: {
        id: 4,
        name: "Sample Tight End",
        position: "TE",
      },
      value: 3000,
    },
    {
      player: {
        id: 1,
        name: "Duplicate Player",
        position: "QB",
      },
      value: 5000,
    },
    {
      player: {
        id: 5,
        name: "Unsupported Position",
        position: "PICK",
      },
      value: 1000,
    },
    {
      player: {
        id: 6,
        name: "Invalid Value",
        position: "WR",
      },
      value: -100,
    },
    {
      player: {
        id: 7,
        name: "Invalid Numeric Value",
        position: "RB",
      },
      value: Number.NaN,
    },
    null,
  ];

  const dataset =
    parseFantasyCalcMarketData(
      sample,
      retrievedAt
    );

  assert(
    dataset.sourceRows === 9,
    "All source rows accounted for"
  );

  assert(
    dataset.eligiblePlayers === 4,
    "Four valid players retained"
  );

  assert(
    dataset.excludedRows === 5,
    "Invalid and duplicate rows excluded"
  );

  assert(
    dataset.players[0].marketValue === 5000,
    "Players sorted by market value"
  );

  assert(
    dataset.players[0].sourcePlayerId === "1",
    "Numeric player IDs standardized"
  );

  assert(
    dataset.players[0].sleeperId === "1001",
    "External player identity preserved"
  );

  assert(
    dataset.players[0].team === "BUF",
    "NFL team information preserved"
  );

  assert(
    dataset.players[0].trend30Day === 100,
    "Market trend information preserved"
  );

  assert(
    dataset.players[1].trend30Day === null,
    "Missing trend information not invented"
  );

  assert(
    dataset.readyForOfficialValuation === false,
    "Dataset cannot authorize official rulings"
  );

  assert(
    dataset.players.every(
      player =>
        player.readyForOfficialValuation === false
    ),
    "Individual players cannot authorize official rulings"
  );

  assertThrows(
    () =>
      parseFantasyCalcMarketData(
        {},
        retrievedAt
      ),
    "Invalid response format rejected"
  );

  assertThrows(
    () =>
      parseFantasyCalcMarketData(
        [],
        retrievedAt
      ),
    "Empty market dataset rejected"
  );

  const report =
    evaluateMarketDataQuality(dataset);

  assert(
    report.passed === false,
    "Insufficient market coverage rejected"
  );

  assert(
    report.eligibleForNormalization === false,
    "Incomplete dataset blocked from normalization"
  );
}

function runConfigurationTests() {
  console.log(
    "\n--- Market Configuration Tests ---"
  );

  const url = new URL(
    buildFantasyCalcMarketUrl()
  );

  assert(
    url.searchParams.get("isDynasty") === "false",
    "Redraft format configured"
  );

  assert(
    url.searchParams.get("numTeams") === "10",
    "Ten-team league configured"
  );

  assert(
    url.searchParams.get("numQbs") === "1",
    "Single-quarterback format configured"
  );

  assert(
    url.searchParams.get("ppr") === "1",
    "Full PPR configured"
  );
}

async function runLiveMarketTest() {
  console.log(
    "\n--- Live FantasyCalc Integration ---"
  );

  const dataset =
    await fetchFantasyCalcMarketValues();

  const quality =
    assertMarketDataQuality(dataset);

  assert(
    dataset.source === "fantasycalc",
    "FantasyCalc source identified"
  );

  assert(
    dataset.players.length >= 100,
    "Live market player coverage verified"
  );

  assert(
    quality.passed,
    "Live market quality validation passed"
  );

  assert(
    quality.eligibleForNormalization,
    "Market dataset eligible for future normalization"
  );

  assert(
    quality.readyForOfficialValuation === false,
    "Official trade rulings remain disabled"
  );

  const uniqueIds = new Set(
    dataset.players.map(
      player => player.sourcePlayerId
    )
  );

  assert(
    uniqueIds.size === dataset.players.length,
    "All live player IDs are unique"
  );

  assert(
    dataset.players.every(
      player =>
        Number.isFinite(player.marketValue) &&
        player.marketValue >= 0
    ),
    "All live market values are valid"
  );

  const staleDataset = {
    ...dataset,

    retrievedAt: new Date(
      Date.now() - 72 * 3600000
    ).toISOString(),
  };

  const staleReport =
    evaluateMarketDataQuality(staleDataset);

  assert(
    staleReport.passed === false,
    "Outdated retrieval rejected"
  );

  assert(
    staleReport.eligibleForNormalization === false,
    "Outdated market data blocked"
  );

  const duplicateDataset = {
    ...dataset,

    players: [
      ...dataset.players,
      dataset.players[0],
    ],

    eligiblePlayers:
      dataset.eligiblePlayers + 1,

    sourceRows:
      dataset.sourceRows + 1,
  };

  const duplicateReport =
    evaluateMarketDataQuality(
      duplicateDataset
    );

  assert(
    duplicateReport.passed === false,
    "Duplicate player dataset rejected"
  );

  console.log(
    "\n--- Live Market Summary ---"
  );

  console.log(
    JSON.stringify(
      {
        source: dataset.source,
        retrievedAt: dataset.retrievedAt,
        sourceRows: dataset.sourceRows,
        eligiblePlayers:
          dataset.eligiblePlayers,
        excludedRows: dataset.excludedRows,
        positiveValuePlayers:
          quality.positiveValuePlayers,
        positionCounts:
          quality.positionCounts,
        qualityPassed: quality.passed,
        readyForOfficialValuation: false,
        warnings: quality.warnings,
      },
      null,
      2
    )
  );

  console.log(
    "\n--- Top 10 External Market Values ---"
  );

  console.table(
    dataset.players.slice(0, 10).map(
      player => ({
        player: player.playerName,
        position: player.position,
        team: player.team,
        value: player.marketValue,
        rank: player.overallRank,
      })
    )
  );
}

async function main() {
  runConfigurationTests();

  runParserTests();

  await runLiveMarketTest();

  console.log(
    `\nSUCCESS: ${passedTests} market integration tests passed.`
  );
}

main().catch(error => {
  console.error(
    "\nFantasyCalc integration test failed."
  );

  console.error(error);

  process.exitCode = 1;
});