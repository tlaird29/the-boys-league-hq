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

import {
  buildBltiInjuryContext,
} from "./blti-injury-timeline";

import {
  buildSupplementalBltiValuations,
} from "./blti-supplemental-valuations";

import {
  combineBltiValuations,
} from "./blti-combined-valuations";

const BLTI_FANTASY_SEASON_POLICY = {
  championshipWeek: 17,
  championshipWeekVerified: false,
  officialRulingsEnabled: false,
} as const;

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

    const injuryContext =
      buildBltiInjuryContext(
        period.season,
        period.throughWeek,
        BLTI_FANTASY_SEASON_POLICY
          .championshipWeek
      );

    const primary =
      calculateExperimentalBltiGrades(
        expanded,
        forecasts,
        injuryContext
      );

    const supplemental =
      buildSupplementalBltiValuations({
        catalog: catalog.players,
        fantasyCalc,
        statsGuy,
        autoDrafters,
        injuryContext,
      });

    const valuations =
      combineBltiValuations(
        primary,
        supplemental
      );

    if (
      valuations.valuedPlayerCount < 50
    ) {
      return unavailable(
        "Insufficient player valuation coverage."
      );
    }

    const coveragePercent =
      valuations.playerCount > 0
        ? Math.round(
            (
              valuations.valuedPlayerCount /
              valuations.playerCount
            ) * 1000
          ) / 10
        : 0;

    return {
      ...valuations,

      status: "experimental" as const,

      season: period.season,

      throughWeek: period.throughWeek,

      forecastCount:
        expanded.forecastCount,

      threeSourceMatches:
        expanded.threeSourceMatches,

      coveragePercent,

      primaryValuedPlayerCount:
        primary.valuedPlayerCount,

      supplementalValuationEnabled:
        true,

      injuryTimelineCount:
        injuryContext.timelines.length,

      injuryAdjustmentEngineEnabled:
        true,

      automaticInjuryTimelineSourceVerified:
        false,

      fantasyChampionshipWeek:
        BLTI_FANTASY_SEASON_POLICY
          .championshipWeek,

      fantasyChampionshipWeekVerified:
        false,

      remainingFantasyWeeks:
        Math.max(
          0,
          BLTI_FANTASY_SEASON_POLICY
            .championshipWeek -
            period.throughWeek
        ),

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