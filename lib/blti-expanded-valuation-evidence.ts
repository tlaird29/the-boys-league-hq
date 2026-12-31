import {
  buildBltiMultiMarketEvidence,
} from "./blti-multi-market-evidence";

import {
  buildBltiAvailabilityEvidence,
} from "./blti-availability-evidence";

import type {
  AutoDraftersDataset,
} from "./autodrafters-market-source";

import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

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
  forecastBltiPerformance,
  type BltiForecastInput,
} from "./blti-performance-forecast";

export function buildExpandedValuationEvidence(
  input: {
    performance:
      readonly BltiPerformanceEvidence[];

    fantasyCalc:
      FantasyCalcMarketDataset | null;

    statsGuy:
      StatsGuyMarketDataset | null;

    autoDrafters:
      AutoDraftersDataset | null;

    catalog:
      readonly StandalonePlayer[];

    forecasts:
      readonly BltiForecastInput[];
  }
) {
  const market =
    buildBltiMultiMarketEvidence(
      input.performance,
      input.fantasyCalc,
      input.statsGuy
    );

  const availability = new Map(
    buildBltiAvailabilityEvidence(
      input.catalog
    ).map(player => [
      player.id,
      player,
    ])
  );

  const forecasts = new Map(
    input.forecasts.map(player => [
      player.playerId,
      forecastBltiPerformance(player),
    ])
  );

  const modelAge =
    (Date.now() -
      Date.parse(
        input.autoDrafters?.inputsAsOf ?? ""
      )) / 3600000;

  if (
    input.autoDrafters &&
    (!Number.isFinite(modelAge) ||
      modelAge < 0 ||
      modelAge > 36)
  ) {
    throw new Error(
      "Stale third-source evidence."
    );
  }

  const players = market.players.map(
    player => {
      const matches =
        (input.autoDrafters?.players ?? []).filter(
          candidate =>
            candidate.sleeperId === player.id ||
            candidate.id === player.gsisId
        );

      const third =
        matches.length === 1 &&
        matches[0].position ===
          player.position &&
        (
          !matches[0].sleeperId ||
          matches[0].sleeperId === player.id
        )
          ? matches[0]
          : null;

      const availabilityEvidence =
        availability.get(player.id);

      const forecast =
        forecasts.get(player.id);

      return {
        ...player,

        autoDraftersValue:
          third?.adValue ?? null,

        autoDraftersIdentityVerified:
          third !== null,

        externalValuationSourceCount:
          player.marketSourceCount +
          (third ? 1 : 0),

        availability:
          availabilityEvidence?.availability ??
          "unknown",

        injuryStatus:
          availabilityEvidence?.injuryStatus ??
          null,

        estimatedPointsPerGame:
          forecast?.estimatedPointsPerGame ??
          null,

        forecastMethod:
          forecast?.method ??
          "unavailable",

        projectionsVerified: false,

        marketConsensusVerified: false,

        grade: null,

        officialRulingsEnabled: false,
      };
    }
  );

  return {
    playerCount: players.length,

    fantasyCalcMatches:
      market.fantasyCalcMatches,

    statsGuyMatches:
      market.statsGuyMatches,

    autoDraftersMatches:
      players.filter(
        player =>
          player.autoDraftersIdentityVerified
      ).length,

    threeSourceMatches:
      players.filter(
        player =>
          player.marketSourceCount >= 3
      ).length,

    threeExternalEvidenceMatches:
      players.filter(
        player =>
          player.externalValuationSourceCount >= 3
      ).length,

    qualifiedThreeSourceMatches: 0,

    forecastCount:
      players.filter(
        player =>
          player.estimatedPointsPerGame !== null
      ).length,

    externalValuationProviders:
      market.independentMarketSources + Number(input.autoDrafters !== null),

    marketProviders: market.independentMarketSources,

    independentModelProviders: Number(input.autoDrafters !== null),

    yahooConnectionRequired: false,

    valuationsReady: false,

    officialRulingsEnabled: false,

    players,
  };
}