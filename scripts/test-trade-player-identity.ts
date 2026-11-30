import {
  fetchFantasyCalcMarketValues,
  parseFantasyCalcMarketData,
} from "../lib/fantasycalc-market-source";

import {
  assertMarketDataQuality,
} from "../lib/trade-market-quality";

import {
  fetchNflversePlayerWeeks,
} from "../lib/nflverse-player-source";

import {
  normalizePlayerName,
  normalizeNflTeam,
  buildNflPlayerIdentityIndex,
  matchMarketPlayerIdentity,
  buildMarketIdentityMatches,
} from "../lib/trade-player-identity";

import type {
  NflPlayerIdentity,
} from "../lib/trade-player-identity";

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

function runNormalizationTests() {
  console.log(
    "\n--- Player Name Normalization ---"
  );

  assert(
    normalizePlayerName("A.J. Brown") ===
      normalizePlayerName("AJ Brown"),
    "Initial punctuation normalized"
  );

  assert(
    normalizePlayerName("Odell Beckham Jr.") ===
      normalizePlayerName("Odell Beckham"),
    "Junior suffix normalized"
  );

  assert(
    normalizePlayerName("Marvin Harrison Jr.") ===
      normalizePlayerName("Marvin Harrison"),
    "Player suffix variation normalized"
  );

  assert(
    normalizePlayerName("Kenneth Walker III") ===
      normalizePlayerName("Kenneth Walker"),
    "Roman numeral suffix normalized"
  );

  assert(
    normalizePlayerName("Ja'Marr Chase") ===
      normalizePlayerName("JaMarr Chase"),
    "Apostrophe variation normalized"
  );

  assert(
    normalizePlayerName("  Josh   Allen  ") ===
      "josh allen",
    "Extra whitespace normalized"
  );

  assert(
    normalizeNflTeam("JAC") === "JAX",
    "Jacksonville team alias normalized"
  );

  assert(
    normalizeNflTeam("WSH") === "WAS",
    "Washington team alias normalized"
  );

  assert(
    normalizeNflTeam("LA") === "LAR",
    "Los Angeles Rams alias normalized"
  );

  assert(
    normalizeNflTeam("LAC") === "LAC",
    "Los Angeles Chargers remain distinct"
  );

  assert(
    normalizeNflTeam(null) === null,
    "Missing team not invented"
  );

  assert(
    normalizeNflTeam("FA") === null,
    "Free agent team not treated as NFL club"
  );
}

function runIdentityTests() {
  console.log(
    "\n--- Player Identity Matching ---"
  );

  const dataset =
    parseFantasyCalcMarketData(
      [
        {
          player: {
            id: 1,
            name: "A.J. Brown",
            position: "WR",
            maybeTeam: "PHI",
            sleeperId: "100",
            espnId: "200",
            yahooId: "300",
          },
          value: 5000,
        },
      ],
      new Date().toISOString()
    );

  const market =
    dataset.players[0];

  const identity: NflPlayerIdentity = {
    playerId: "test-nfl-001",

    playerName: "AJ Brown",

    position: "WR",

    lastRecordedTeam: "PHI",

    season: 2025,

    latestRecordedWeek: 18,

    normalizedName:
      normalizePlayerName("AJ Brown"),

    positionConflict: false,

    nameConflict: false,
  };

  const exact =
    matchMarketPlayerIdentity(
      market,
      [identity]
    );

  assert(
    exact.status === "matched",
    "Exact normalized player matched"
  );

  assert(
    exact.confidence === 95,
    "Name position and team confidence assigned"
  );

  assert(
    exact.nflversePlayerId ===
      "test-nfl-001",
    "NFLverse identity preserved"
  );

  assert(
    exact.sleeperId === "100" &&
    exact.espnId === "200" &&
    exact.yahooId === "300",
    "External provider identifiers preserved"
  );

  assert(
    exact.identityVerified === false,
    "Name matching is not independent ID verification"
  );

  const changedTeam =
    matchMarketPlayerIdentity(
      market,
      [
        {
          ...identity,
          lastRecordedTeam: "TEN",
        },
      ]
    );

  assert(
    changedTeam.status === "matched" &&
    changedTeam.confidence === 85,
    "Team changes reduce matching confidence"
  );

  const wrongPosition =
    matchMarketPlayerIdentity(
      market,
      [
        {
          ...identity,
          position: "RB",
        },
      ]
    );

  assert(
    wrongPosition.status === "unmatched",
    "Incorrect position prevents matching"
  );

  const ambiguous =
    matchMarketPlayerIdentity(
      market,
      [
        identity,
        {
          ...identity,
          playerId: "test-nfl-002",
        },
      ]
    );

  assert(
    ambiguous.status === "ambiguous",
    "Duplicate normalized names blocked"
  );

  assert(
    ambiguous.nflversePlayerId === null,
    "Ambiguous match does not assign NFL ID"
  );

  const suffixCollision =
    matchMarketPlayerIdentity(
      market,
      [
        identity,
        {
          ...identity,
          playerId: "test-nfl-003",
          playerName: "AJ Brown Jr.",
        },
      ]
    );

  assert(
    suffixCollision.status === "ambiguous",
    "Suffix normalization collisions blocked"
  );

  const positionConflict =
    matchMarketPlayerIdentity(
      market,
      [
        {
          ...identity,
          positionConflict: true,
        },
      ]
    );

  assert(
    positionConflict.status === "ambiguous",
    "Conflicting position history blocked"
  );

  const nameConflict =
    matchMarketPlayerIdentity(
      market,
      [
        {
          ...identity,
          nameConflict: true,
        },
      ]
    );

  assert(
    nameConflict.status === "ambiguous",
    "Conflicting name history blocked"
  );

  const missing =
    matchMarketPlayerIdentity(
      market,
      []
    );

  assert(
    missing.status === "unmatched",
    "Missing player remains unmatched"
  );

  const duplicateClaims =
    buildMarketIdentityMatches(
      [
        market,
        {
          ...market,
          sourcePlayerId: "2",
        },
      ],
      [identity]
    );

  assert(
    duplicateClaims.matchedPlayers === 0,
    "Duplicate NFL identity claims blocked"
  );

  assert(
    duplicateClaims.ambiguousPlayers === 2,
    "Both duplicate claims marked ambiguous"
  );

  assert(
    duplicateClaims.matches.every(
      match =>
        match.nflversePlayerId === null
    ),
    "Conflicting NFL assignments removed"
  );

  assert(
    duplicateClaims.readyForOfficialValuation === false,
    "Official valuation remains disabled"
  );
}

async function runLiveIdentityTest() {
  console.log(
    "\n--- Live Cross-Source Identity Test ---"
  );

  const season = Number(
    process.env.IDENTITY_TEST_SEASON ??
      new Date().getUTCFullYear()
  );

  const throughWeek = Number(
    process.env.IDENTITY_TEST_WEEK ?? 18
  );

  const [
    market,
    nflverse,
  ] = await Promise.all([
    fetchFantasyCalcMarketValues(),

    fetchNflversePlayerWeeks(season),
  ]);

  assertMarketDataQuality(market);

  const identities =
    buildNflPlayerIdentityIndex(
      nflverse.players,
      season,
      throughWeek
    );

  assert(
    identities.length > 100,
    "NFL identity coverage verified"
  );

  assert(
    new Set(
      identities.map(
        player => player.playerId
      )
    ).size === identities.length,
    "NFL identity index contains unique IDs"
  );

  const result =
    buildMarketIdentityMatches(
      market.players,
      identities
    );

  assert(
    result.matchedPlayers > 0,
    "Live cross-source matching successful"
  );

  assert(
    result.matchedPlayers +
      result.unmatchedPlayers +
      result.ambiguousPlayers ===
      result.totalMarketPlayers,
    "Every market player accounted for"
  );

  const matchedIds =
    result.matches
      .filter(
        match => match.status === "matched"
      )
      .map(
        match => match.nflversePlayerId
      );

  assert(
    new Set(matchedIds).size ===
      matchedIds.length,
    "No duplicate NFL player assignments"
  );

  assert(
    result.matches
      .filter(
        match => match.status !== "matched"
      )
      .every(
        match =>
          match.nflversePlayerId === null
      ),
    "Unresolved identities remain unassigned"
  );

  assert(
    result.matches.every(
      match =>
        match.readyForOfficialValuation === false
    ),
    "No player authorized for official valuation"
  );

  assert(
    result.independentlyVerifiedPlayers === 0,
    "Unverified matches not presented as verified"
  );

  console.log(
    "\n--- Identity Matching Summary ---"
  );

  console.log(
    JSON.stringify(
      {
        season,
        throughWeek,

        marketPlayers:
          result.totalMarketPlayers,

        nflIdentities:
          result.totalNflIdentities,

        matchedPlayers:
          result.matchedPlayers,

        unmatchedPlayers:
          result.unmatchedPlayers,

        ambiguousPlayers:
          result.ambiguousPlayers,

        highConfidenceMatches:
          result.highConfidenceMatches,

        matchRate:
          result.matchRate,

        independentlyVerifiedPlayers:
          result.independentlyVerifiedPlayers,

        officialRulingsEnabled:
          result.officialRulingsEnabled,
      },
      null,
      2
    )
  );

  console.log(
    "\n--- Top Market Player Identity Matches ---"
  );

  console.table(
    result.matches
      .slice(0, 25)
      .map(match => ({
        marketPlayer:
          match.marketPlayerName,

        nflPlayer:
          match.nflversePlayerName,

        position:
          match.position,

        status:
          match.status,

        confidence:
          match.confidence,
      }))
  );

  console.log(
    "\n--- Unresolved Player Sample ---"
  );

  console.table(
    result.matches
      .filter(
        match => match.status !== "matched"
      )
      .slice(0, 25)
      .map(match => ({
        player:
          match.marketPlayerName,

        position:
          match.position,

        status:
          match.status,

        issues:
          match.issues.join(" | "),
      }))
  );
}

async function main() {
  runNormalizationTests();

  runIdentityTests();

  await runLiveIdentityTest();

  console.log(
    `\nSUCCESS: ${passedTests} player identity tests passed.`
  );
}

main().catch(error => {
  console.error(
    "\nPlayer identity integration failed."
  );

  console.error(error);

  process.exitCode = 1;
});