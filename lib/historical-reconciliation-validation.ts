
import type {
  HistoricalReconciliationResult,
} from "./historical-reconciliation-coordinator";

import {
  LEAGUE_START_YEAR,
} from "./league-managers";

export function validateHistoricalReconciliation(
  result: HistoricalReconciliationResult,
  throughSeason: number
): string[] {

  const issues: string[] = [];

  if (
    !Number.isInteger(throughSeason) ||
    throughSeason < LEAGUE_START_YEAR
  ) {
    return [
      "Invalid reconciliation target.",
    ];
  }

  const expectedSeasons =
    throughSeason - LEAGUE_START_YEAR + 1;

  if (
    result.status !== "verified" ||
    result.verified !== true
  ) {
    issues.push(
      "Historical reconciliation is not verified."
    );
  }

  if (
    result.sourceLoaded !== true
  ) {
    issues.push(
      "Historical source was not loaded."
    );
  }

  if (
    result.seasonsPrepared !== expectedSeasons
  ) {
    issues.push(
      "Historical season coverage is incomplete."
    );
  }

  const processing =
    result.processing;

  if (!processing) {
    issues.push(
      "Historical processing result is unavailable."
    );

    return issues;
  }

  if (
    processing.verified !== true ||
    processing.pipeline?.verified !== true ||
    !processing.records
  ) {
    issues.push(
      "Verified historical records are unavailable."
    );
  }

  if (
    processing.seasonsPrepared !== expectedSeasons
  ) {
    issues.push(
      "Historical processing coverage is incomplete."
    );
  }

  const reports =
    processing.preparationReports;

  const seasons =
    new Set<number>();

  for (const report of reports) {

    if (
      report.season < LEAGUE_START_YEAR ||
      report.season > throughSeason ||
      !Number.isInteger(report.season)
    ) {
      issues.push(
        "Unexpected historical season report."
      );
    }

    if (
      seasons.has(report.season)
    ) {
      issues.push(
        `Duplicate report for ${report.season}.`
      );
    }

    seasons.add(report.season);

    if (
      report.verified !== true ||
      report.issues.length > 0
    ) {
      issues.push(
        `Season ${report.season} requires review.`
      );
    }
  }

  for (
    let season = LEAGUE_START_YEAR;
    season <= throughSeason;
    season++
  ) {
    if (!seasons.has(season)) {
      issues.push(
        `Missing verified report for ${season}.`
      );
    }
  }

  if (
    result.issues.length > 0 ||
    processing.issues.length > 0
  ) {
    issues.push(
      "Unresolved reconciliation issues remain."
    );
  }

  if (
    result.publicationAuthorized !== false ||
    processing.readyForPublication !== false
  ) {
    issues.push(
      "Unexpected publication authorization."
    );
  }

  return [...new Set(issues)];
}
