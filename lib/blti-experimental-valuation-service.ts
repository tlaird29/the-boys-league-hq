import "server-only";

import {
  loadCompletedNflWeek,
} from "./blti-nfl-completed-week";

import {
  readBltiNflPerformance,
} from "./blti-nfl-performance-reader";

import {
  readBltiPlayerCatalog,
} from "./blti-player-catalog-reader";

import {
  buildBltiPerformanceEvidence,
} from "./blti-performance-evidence";

import {
  fetchFantasyCalcMarketValues,
} from "./fantasycalc-market-source";

import {
  fetchStatsGuyMarketValues,
} from "./stats-guy-market-source";

import {
  fetchAutoDraftersValues,
} from "./autodrafters-market-source";

import {
  buildExpandedValuationEvidence,
} from "./blti-expanded-valuation-evidence";

import {
  buildLiveForecastInputs,
} from "./blti-live-forecast-adapter";

import {
  calculateExperimentalBltiGrades,
} from "./blti-experimental-grades";

export async function loadExperimentalBltiCatalog() {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    players: [],
    officialRulingsEnabled: false,
  });

  try {
    const period =
      await loadCompletedNflWeek();

    if (period.status !== "ready") {
      return unavailable(period.reason);
    }

    const [
      performance,
      catalog,
      fantasyCalc,
      statsGuy,
      autoDrafters,
    ] = await Promise.all([
      readBltiNflPerformance(
        period.season,
        period.throughWeek
      ),
      readBltiPlayerCatalog(),
      fetchFantasyCalcMarketValues(),
      fetchStatsGuyMarketValues(),
      fetchAutoDraftersValues(),
    ]);

    if (
      performance.status !== "experimental"
    ) {
      return unavailable(
        "Current NFL performance unavailable."
      );
    }

    if (catalog.status !== "ready") {
      return unavailable(
        "Current player catalog unavailable."
      );
    }

    const forecasts =
      buildLiveForecastInputs(
        performance.players
      );

    if (forecasts.length < 100) {
      return unavailable(
        "Insufficient live forecasting evidence."
      );
    }

    const evidence =
      buildBltiPerformanceEvidence(
        performance.players,
        period.season,
        period.throughWeek
      );

    const expanded =
      buildExpandedValuationEvidence({
        performance: evidence.players,
        fantasyCalc,
        statsGuy,
        autoDrafters,
        catalog: catalog.players,
        forecasts,
      });

    const valuations =
      calculateExperimentalBltiGrades(
        expanded,
        forecasts
      );

    if (
      valuations.valuedPlayerCount < 50
    ) {
      return unavailable(
        "Insufficient player valuation coverage."
      );
    }

    return {
      ...valuations,

      status: "experimental" as const,

      season: period.season,

      throughWeek: period.throughWeek,

      forecastCount:
        expanded.forecastCount,

      threeSourceMatches:
        expanded.threeSourceMatches,

      sourceAttribution: [
        "FantasyCalc",
        "Stats Guy Fantasy",
        "AutoDrafters",
        "nflverse",
        "Sleeper",
        "DynastyProcess",
      ],

      yahooConnectionRequired: false,

      officialRulingsEnabled: false,
    };
  } catch (error) {
    console.error(
      "Experimental BLTI catalog:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return unavailable(
      "Experimental valuation calculation failed."
    );
  }
}