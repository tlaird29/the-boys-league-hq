import type {
  BltiPerformanceEvidence,
} from "./blti-performance-evidence";

import type {
  FantasyCalcMarketDataset,
} from "./fantasycalc-market-source";

import type {
  StatsGuyMarketDataset,
} from "./stats-guy-market-source";

import {
  buildBltiMarketEvidence,
} from "./blti-market-evidence";

export function buildBltiMultiMarketEvidence(
  performance: readonly BltiPerformanceEvidence[],
  fantasyCalc: FantasyCalcMarketDataset | null,
  statsGuy: StatsGuyMarketDataset | null,
  now = Date.now()
) {
  const first =
    fantasyCalc
      ? buildBltiMarketEvidence(performance, fantasyCalc, now)
      : {
          matchedPlayerCount: 0,
          players: performance.map(player => ({
            ...player,
            marketSource: null,
            marketSourceCount: 0,
            externalMarketValue: null,
            externalMarketRank: null,
            externalPositionRank: null,
            normalizedMarketEvidence: null,
            marketIdentityVerified: false,
            marketConsensusVerified: false,
            passingTouchdownCompatibilityVerified: false,
            sourceAuthorizationVerified: false,
            grade: null,
            officialRulingsEnabled: false,
          })),
        };

  const ageHours =
    (now - Date.parse(statsGuy?.asOf ?? "")) /
    3600000;

  if (
    statsGuy &&
    (
      !Number.isFinite(ageHours) ||
      ageHours < 0 ||
      ageHours > 48
    )
  ) {
    throw new Error(
      "Stats Guy evidence is stale."
    );
  }

  const index = new Map<
    string,
    StatsGuyMarketDataset["players"]
  >();

  for (const player of (statsGuy?.players ?? [])) {
    const existing =
      index.get(player.id) ?? [];

    existing.push(player);

    index.set(player.id, existing);
  }

  const maximumValue = Math.max(
    0,
    ...(statsGuy?.players ?? []).map(
      player => player.marketValue
    )
  );

  if (
    statsGuy &&
    (
      !Number.isFinite(maximumValue) ||
      maximumValue <= 0
    )
  ) {
    throw new Error(
      "Invalid second market distribution."
    );
  }

  const players = first.players.map(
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

      const secondEvidence =
        match
          ? Math.round(
              match.marketValue /
              maximumValue *
              10000
            ) / 100
          : null;

      const values = [
        player.normalizedMarketEvidence,
        secondEvidence,
      ].filter(
        (value): value is number =>
          value !== null
      );

      const preliminaryMarketEvidence =
        values.length
          ? Math.round(
              values.reduce(
                (sum, value) =>
                  sum + value,
                0
              ) /
              values.length *
              100
            ) / 100
          : null;

      return {
        ...player,

        statsGuyMarketValue:
          match?.marketValue ?? null,

        statsGuyMarketRank:
          match?.overallRank ?? null,

        statsGuyMarketEvidence:
          secondEvidence,

        statsGuyIdentityVerified:
          match !== null,

        marketSourceCount:
          values.length,

        marketSources: [
          ...(player.marketIdentityVerified
            ? ["fantasycalc"]
            : []),

          ...(match
            ? ["stats-guy-fantasy"]
            : []),
        ],

        preliminaryMarketEvidence,

        marketEvidenceSpread:
          values.length === 2
            ? Math.round(
                Math.abs(
                  values[0] - values[1]
                ) * 100
              ) / 100
            : null,

        marketConsensusVerified: false,

        grade: null,

        officialRulingsEnabled: false,
      };
    }
  );

  return {
    playerCount: players.length,

    fantasyCalcMatches:
      first.matchedPlayerCount,

    statsGuyMatches:
      players.filter(
        player =>
          player.statsGuyIdentityVerified
      ).length,

    twoSourceMatches:
      players.filter(
        player =>
          player.marketSourceCount === 2
      ).length,

    anySourceMatches:
      players.filter(
        player =>
          player.marketSourceCount > 0
      ).length,

    independentMarketSources: Number(fantasyCalc !== null) + Number(statsGuy !== null),

    requiredIndependentMarketSources: 3,

    marketConsensusVerified: false,

    projectionsVerified: false,

    valuationsReady: false,

    yahooConnectionRequired: false,

    officialRulingsEnabled: false,

    players,
  };
}