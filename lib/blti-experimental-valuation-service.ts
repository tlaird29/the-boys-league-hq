import { BLTI_PROPRIETARY_POLICY } from "./blti-proprietary-policy";

import "server-only";

import {
  buildAutomaticInjuryIntelligence,
  BLTI_PLAYER_INTELLIGENCE_POLICY,
} from "./blti-player-intelligence";

import {
  buildMarketQualificationStatus,
} from "./blti-market-consensus";

import {
  fetchTheTradeCalc,
  buildTheTradeCalcEvidence,
} from "./thetradecalc-market-source";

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
  applyLiveProprietaryGrades,
} from "./blti-live-proprietary-grades";

import {
  buildBltiInjuryContext,
} from "./blti-injury-timeline";

import {
  buildSupplementalBltiValuations,
} from "./blti-supplemental-valuations";

import {
  combineBltiValuations,
} from "./blti-combined-valuations";

import {
  loadBltiLiveKickerPerformance,
} from "./blti-live-kicker-performance";

import {
  buildBltiLiveKickerGrades,
} from "./blti-live-kicker-grades";

import {
  loadBltiLiveDefenseEvidence,
} from "./blti-live-defense-evidence";

import { loadDefenseSchedule } from "./blti-defense-game-coverage";

import {
  buildBltiProvisionalDefenseGrades,
  BLTI_PROVISIONAL_DEFENSE_POLICY,
} from "./blti-provisional-defense-grades";

import {
  buildBltiShortSampleGrades,
  BLTI_SHORT_SAMPLE_POLICY,
} from "./blti-short-sample-grades";

import {
  buildBltiFinalReadiness,
  checkBltiRefreshWindow,
} from "./blti-final-readiness";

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

    const window = checkBltiRefreshWindow(
      period.season,
      period.throughWeek,
      BLTI_FANTASY_SEASON_POLICY.championshipWeek
    );

    if (!window.ready) return unavailable(window.reason);

    const [
      performance,
      catalog,
      fantasyCalc,
      statsGuy,
      autoDrafters,
      defenseEvidence,
      defenseSchedule,
      theTradeCalc,
    ] = await Promise.all([
      readBltiNflPerformance(
        period.season,
        period.throughWeek
      ),

      readBltiPlayerCatalog(),

      fetchFantasyCalcMarketValues().catch(() => {
        console.warn("BLTI: FantasyCalc unavailable; excluding source.");
        return null;
      }),

      fetchStatsGuyMarketValues().catch(() => {
        console.warn(
          "BLTI: Stats Guy unavailable; excluding source."
        );
        return null;
      }),

      fetchAutoDraftersValues().catch(() => {
        console.warn("BLTI: AutoDrafters unavailable; excluding model.");
        return null;
      }),

      loadBltiLiveDefenseEvidence(
        period.season,
        period.throughWeek
      ).catch(() => null),

      loadDefenseSchedule(
        period.season,
        period.throughWeek
      ).catch(() => []),

      fetchTheTradeCalc().catch(() => {
        console.warn(
          "BLTI: TheTradeCalc unavailable; excluding supplemental evidence."
        );
        return null;
      }),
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

    const kickerPerformance =
      await loadBltiLiveKickerPerformance(
        catalog.players,
        period.season,
        period.throughWeek
      ).catch(error => {
        console.error(
          "BLTI kicker evidence:",
          error instanceof Error
            ? error.message
            : "Unknown error."
        );

        return null;
      });

    const kickerGrades =
      kickerPerformance
        ? buildBltiLiveKickerGrades(
            kickerPerformance,
            catalog.players
              .filter(player =>
                player.position === "K" &&
                player.active &&
                player.team !== null
              )
              .map(player => player.id)
          )
        : undefined;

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

    const automaticInjuryEvidence =
      buildAutomaticInjuryIntelligence(
        catalog.players,
        catalog.retrievedAt
      );

    const injuryContext =
      buildBltiInjuryContext(
        period.season,
        period.throughWeek,
        BLTI_FANTASY_SEASON_POLICY
          .championshipWeek
      );

    const baseline =
      calculateExperimentalBltiGrades(
        expanded,
        forecasts,
        injuryContext
      );

    const primary =
      applyLiveProprietaryGrades({
        primary: baseline,
        evidence: expanded,
        season: period.season,
        throughWeek: period.throughWeek,
        championshipWeek:
          BLTI_FANTASY_SEASON_POLICY
            .championshipWeek,
      });

    const supplemental =
      buildSupplementalBltiValuations({
        catalog: catalog.players,
        fantasyCalc,
        statsGuy,
        autoDrafters,
        injuryContext,
      });

    const defenseGrades =
      buildBltiProvisionalDefenseGrades(
        defenseEvidence,
        defenseSchedule,
        catalog.players,
        catalog.retrievedAt,
        period.season,
        period.throughWeek
      );

    const shortSamples = buildBltiShortSampleGrades({
      profiles: performance.players,
      catalog: catalog.players,
      performanceRetrievedAt: performance.retrievedAt,
      catalogRetrievedAt: catalog.retrievedAt,
      season: period.season,
      throughWeek: period.throughWeek,
      championshipWeek:
        BLTI_FANTASY_SEASON_POLICY.championshipWeek,
    });

    const valuations =
      combineBltiValuations(
        primary,
        supplemental,
        kickerGrades,
        defenseGrades,
        shortSamples
      );

    if (
      valuations.valuedPlayerCount < 50
    ) {
      return unavailable(
        "Insufficient player valuation coverage."
      );
    }

    const theTradeCalcEvidence =
      buildTheTradeCalcEvidence(
        valuations.players,
        theTradeCalc
      );

    const coveragePercent =
      valuations.playerCount > 0
        ? Math.round(
            (
              valuations.valuedPlayerCount /
              valuations.playerCount
            ) * 1000
          ) / 10
        : 0;

    const result = {
      ...valuations,

      status: "experimental" as const,

      season: period.season,

      throughWeek: period.throughWeek,

      proprietaryFormulaEnabled: true,

      proprietaryFormulaVersion:
        BLTI_PROPRIETARY_POLICY.version,

      supplementalIntegrationVersion:
        "4.2.0-experimental",

      theTradeCalcEvidence,

      marketConsensusVerified: false,

      marketQualification:
        buildMarketQualificationStatus(
          statsGuy !== null,
          theTradeCalcEvidence.matchedPlayerCount > 0,
          {
            fantasyCalcAvailable: fantasyCalc !== null,
            autoDraftersAvailable: autoDrafters !== null,
          }
        ),

      marketConsensusIntegrationVersion:
        "4.4.0-experimental",

      marketProviderCount: expanded.marketProviders,

      independentModelProviderCount: expanded.independentModelProviders,

      forecastCount:
        expanded.forecastCount,

      threeSourceMatches:
        expanded.qualifiedThreeSourceMatches,

      threeExternalEvidenceMatches:
        expanded.threeExternalEvidenceMatches,

      coveragePercent,

      primaryValuedPlayerCount:
        primary.valuedPlayerCount,

      supplementalValuationEnabled: true,

      kickerValuationEnabled:
        kickerGrades?.status ===
        "experimental",

      kickerEvidence: {
        status:
          kickerGrades?.status ??
          "unavailable",

        eligiblePlayers:
          kickerPerformance
            ?.eligiblePlayers.length ?? 0,

        identityCoveragePercent:
          kickerPerformance
            ?.identityCoveragePercent ?? 0,

        rejectedPlayers:
          kickerPerformance
            ?.rejectedMappingPlayers ?? 0,

        retrievedAt:
          kickerPerformance
            ?.retrievedAt ?? null,

        reason:
          kickerGrades?.reason ??
          (
            kickerGrades
              ? null
              : "Kicker evidence unavailable."
          ),
      },

      shortSampleEvidence: {
        version: BLTI_SHORT_SAMPLE_POLICY.version,
        status: shortSamples.status,
        reason: shortSamples.reason,
        candidateCount: shortSamples.players.length,
        resolvedCount: valuations.shortSampleResolvedCount,
        maximumGrade: BLTI_SHORT_SAMPLE_POLICY.maximumGrade,
        projectionsVerified: false,
        officialRulingsEnabled: false,
      },

      defenseEvidence: {
        provisionalVersion:
          BLTI_PROVISIONAL_DEFENSE_POLICY.version,

        provisionalStatus: defenseGrades.status,

        provisionalReason: defenseGrades.reason,

        provisionalValuationEnabled:
          valuations.defenseProvisionalResolvedCount > 0,

        provisionalGradedPlayers:
          valuations.defenseProvisionalResolvedCount,

        status:
          defenseEvidence?.status ??
          "unavailable",

        teamCount:
          defenseEvidence?.teamCount ?? 0,

        recordCount:
          defenseEvidence?.recordCount ?? 0,

        missingCategories:
          defenseEvidence
            ?.missingCategories ?? [],

        intelligence:
          defenseEvidence?.intelligence ?? null,

        pointsAllowedVerified: false,

        extraPointReturnsVerified: false,

        touchdownClassificationVerified:
          false,

        valuationEnabled: false,
      },

      playerIntelligenceVersion:
        BLTI_PLAYER_INTELLIGENCE_POLICY.version,

      automaticInjuryEvidence,

      injuryTimelineCount:
        injuryContext.timelines.length,

      injuryAdjustmentEngineEnabled: true,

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
        ...(fantasyCalc ? ["FantasyCalc"] : []),
        ...(statsGuy ? ["Stats Guy Fantasy"] : []),
        ...(autoDrafters ? ["AutoDrafters"] : []),
        ...(theTradeCalcEvidence.matchedPlayerCount > 0
          ? ["TheTradeCalc"]
          : []),
        "nflverse",
        "Sleeper",
        "DynastyProcess",
      ],

      yahooConnectionRequired: false,

      officialRulingsEnabled: false,
    };

    return {
      ...result,
      finalReadiness: buildBltiFinalReadiness(result),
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
