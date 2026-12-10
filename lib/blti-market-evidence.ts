import type {
  FantasyCalcMarketDataset,
} from "./fantasycalc-market-source";

import type {
  BltiPerformanceEvidence,
} from "./blti-performance-evidence";

export function buildBltiMarketEvidence(
  performance: readonly BltiPerformanceEvidence[],
  market: FantasyCalcMarketDataset,
  now = Date.now()
) {
  const ageHours =
    (now - Date.parse(market.retrievedAt)) /
    3600000;

  if (
    !Number.isFinite(ageHours) ||
    ageHours < 0 ||
    ageHours > 48
  ) {
    throw new Error(
      "Market evidence is stale."
    );
  }

  if (
    market.settings.isDynasty !== false ||
    market.settings.numTeams !== 10 ||
    market.settings.numQbs !== 1 ||
    market.settings.ppr !== 1
  ) {
    throw new Error(
      "Incompatible market settings."
    );
  }

  const index = new Map<
    string,
    FantasyCalcMarketDataset["players"]
  >();

  for (const player of market.players) {
    if (!player.sleeperId) continue;

    const existing =
      index.get(player.sleeperId) ?? [];

    existing.push(player);

    index.set(
      player.sleeperId,
      existing
    );
  }

  const maximumMarketValue =
    Math.max(
      0,
      ...market.players.map(
        player => player.marketValue
      )
    );

  if (
    !Number.isFinite(maximumMarketValue) ||
    maximumMarketValue <= 0
  ) {
    throw new Error(
      "Invalid market value distribution."
    );
  }

  const players = performance.map(
    player => {
      const candidates =
        index.get(player.id) ?? [];

      const match =
        candidates.length === 1 &&
        candidates[0].position ===
          player.position &&
        Number.isFinite(
          candidates[0].marketValue
        ) &&
        candidates[0].marketValue >= 0
          ? candidates[0]
          : null;

      return {
        ...player,

        marketSource:
          match ? "fantasycalc" : null,

        marketSourceCount:
          match ? 1 : 0,

        externalMarketValue:
          match?.marketValue ?? null,

        externalMarketRank:
          match?.overallRank ?? null,

        externalPositionRank:
          match?.positionRank ?? null,

        normalizedMarketEvidence:
          match
            ? Math.round(
                match.marketValue /
                maximumMarketValue *
                10000
              ) / 100
            : null,

        marketIdentityVerified:
          match !== null,

        marketConsensusVerified: false,

        passingTouchdownCompatibilityVerified:
          false,

        sourceAuthorizationVerified: false,

        grade: null,

        officialRulingsEnabled: false,
      };
    }
  );

  const matchedPlayerCount =
    players.filter(
      player =>
        player.marketIdentityVerified
    ).length;

  return {
    source: "fantasycalc" as const,

    retrievedAt:
      market.retrievedAt,

    sourceUrl:
      market.sourceUrl,

    ageHours,

    playerCount:
      players.length,

    matchedPlayerCount,

    unmatchedPlayerCount:
      players.length -
      matchedPlayerCount,

    marketCoveragePercent:
      players.length
        ? Math.round(
            matchedPlayerCount /
            players.length *
            10000
          ) / 100
        : 0,

    independentMarketSources: 1,

    players,

    yahooConnectionRequired: false,

    marketConsensusVerified: false,

    valuationsReady: false,

    officialRulingsEnabled: false,
  };
}