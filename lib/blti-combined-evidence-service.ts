import "server-only";

import {
  loadBltiValuationEvidence,
} from "./blti-valuation-evidence-service";

import {
  fetchFantasyCalcMarketValues,
} from "./fantasycalc-market-source";

import {
  buildBltiMarketEvidence,
} from "./blti-market-evidence";

export async function loadBltiCombinedEvidence() {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    players: [],
    valuationsReady: false,
    yahooConnectionRequired: false,
    officialRulingsEnabled: false,
  });

  try {
    const [
      performance,
      market,
    ] = await Promise.all([
      loadBltiValuationEvidence(),
      fetchFantasyCalcMarketValues(),
    ]);

    if (
      performance.status !== "experimental"
    ) {
      return unavailable(
        performance.reason
      );
    }

    const combined =
      buildBltiMarketEvidence(
        performance.players,
        market
      );

    if (
      combined.matchedPlayerCount === 0
    ) {
      return unavailable(
        "No verified market identity matches."
      );
    }

    return {
      ...combined,

      status: "experimental" as const,

      season:
        performance.season,

      throughWeek:
        performance.throughWeek,

      performanceRetrievedAt:
        performance.retrievedAt,

      performanceIdentityCoverage:
        performance.identityCoveragePercent,

      performanceAvailable: true,

      marketAvailable: true,

      marketConsensusVerified: false,

      projectionsVerified: false,

      availabilityVerified: false,

      historicalCalibrationVerified: false,

      valuationsReady: false,

      officialRulingsEnabled: false,
    };
  } catch (error) {
    console.error(
      "BLTI combined evidence failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return unavailable(
      "Combined market evidence unavailable."
    );
  }
}