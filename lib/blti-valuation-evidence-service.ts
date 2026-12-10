import "server-only";

import {
  loadCompletedNflWeek,
} from "./blti-nfl-completed-week";

import {
  readBltiNflPerformance,
} from "./blti-nfl-performance-reader";

import {
  buildBltiPerformanceEvidence,
} from "./blti-performance-evidence";

export async function loadBltiValuationEvidence() {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    players: [],
    yahooConnectionRequired: false,
    officialRulingsEnabled: false,
  });

  try {
    const period =
      await loadCompletedNflWeek();

    if (period.status !== "ready") {
      return unavailable(
        period.reason
      );
    }

    const performance =
      await readBltiNflPerformance(
        period.season,
        period.throughWeek
      );

    if (
      performance.status !== "experimental"
    ) {
      return unavailable(
        "Fresh current-week performance required."
      );
    }

    const evidence =
      buildBltiPerformanceEvidence(
        performance.players,
        period.season,
        period.throughWeek
      );

    return {
      ...evidence,
      status: "experimental" as const,
      retrievedAt:
        performance.retrievedAt,
      identityCoveragePercent:
        performance.identityCoveragePercent,
      ageHours:
        performance.ageHours,
      performanceAvailable: true,
      marketConsensusVerified: false,
      availabilityVerified: false,
      projectionsVerified: false,
      historicalCalibrationVerified: false,
      valuationsReady: false,
      officialRulingsEnabled: false,
    };
  } catch {
    return unavailable(
      "Valuation evidence retrieval failed."
    );
  }
}