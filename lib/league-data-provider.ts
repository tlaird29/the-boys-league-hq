
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  processHistoricalLeague,
  type HistoricalProcessingInput,
} from "./historical-processing";

import {
  evaluateRecordBookPublication,
} from "./record-book-publication";

export type LeagueHistoricalRecords =
  NonNullable<
    ReturnType<
      typeof processHistoricalLeague
    >["records"]
  >;

export type LeagueDataSnapshot = {
  status:
    | "authorization-required"
    | "awaiting-data"
    | "needs-review"
    | "verified";

  source: "none" | "yahoo";

  verified: boolean;
  publicationAuthorized: boolean;
  throughSeason: number | null;
  seasonsVerified: number;
  matchupsVerified: number;
  completedChampionships: number;
  excludedConsolationMatchups: number;
  coveragePercentage: number;
  records: LeagueHistoricalRecords | null;
  issues: string[];
  message: string;
};

function unavailableSnapshot(
  status: LeagueDataSnapshot["status"],
  message: string,
  issues: string[] = []
): LeagueDataSnapshot {
  return {
    status,
    source: "none",
    verified: false,
    publicationAuthorized: false,
    throughSeason: null,
    seasonsVerified: 0,
    matchupsVerified: 0,
    completedChampionships: 0,
    excludedConsolationMatchups: 0,
    coveragePercentage: 0,
    records: null,
    issues,
    message,
  };
}

function historicalPublicationPermissionsAllowed() {
  const { permissions } =
    getHistoricalAccessPolicy();

  return (
    permissions.personalRetrieval === true &&
    permissions.historicalRetention === true &&
    permissions.leaguePublication === true
  );
}

export async function getLeagueDataSnapshot():
  Promise<LeagueDataSnapshot> {

  if (!historicalPublicationPermissionsAllowed()) {
    return unavailableSnapshot(
      "authorization-required",
      "Official historical records are awaiting " +
      "authorized data integration."
    );
  }

  // Production source integration remains disabled.
  // Never substitute fictional historical records.

  return unavailableSnapshot(
    "awaiting-data",
    "Historical records are awaiting " +
    "verified source data."
  );
}

export function prepareHistoricalRecordSnapshot(
  input: HistoricalProcessingInput
): LeagueDataSnapshot {

  if (!historicalPublicationPermissionsAllowed()) {
    return unavailableSnapshot(
      "authorization-required",
      "Historical processing and publication " +
      "are not authorized."
    );
  }

  try {
    const result =
      processHistoricalLeague(input);

    const pipeline = result.pipeline;

    if (
      !result.verified ||
      !pipeline ||
      !pipeline.verified ||
      !result.records
    ) {
      const issues = [
        ...result.issues,

        ...result.preparationReports.flatMap(
          report =>
            report.issues.map(
              issue => `${report.season}: ${issue}`
            )
        ),

        ...(pipeline?.reports.flatMap(
          report =>
            report.issues.map(
              issue => `${report.season}: ${issue}`
            )
        ) ?? []),
      ];

      return unavailableSnapshot(
        "needs-review",
        "Historical verification is incomplete.",
        [...new Set(issues)]
      );
    }

    return {
      status: "verified",
      source: "none",
      verified: true,
      publicationAuthorized: false,

      throughSeason: input.throughSeason,

      seasonsVerified:
        pipeline.seasonsVerified,

      matchupsVerified:
        pipeline.matchupsVerified,

      completedChampionships:
        pipeline.completedChampionships,

      excludedConsolationMatchups:
        pipeline.excludedConsolationMatchups,

      coveragePercentage:
        pipeline.coveragePercentage,

      records: result.records,
      issues: [],

      message:
        "Historical calculations verified. " +
        "Trusted source verification and " +
        "publication approval remain required.",
    };

  } catch {
    return unavailableSnapshot(
      "needs-review",
      "Historical processing could not be completed."
    );
  }
}

export function getRecordBookPublicationReview(
  snapshot: LeagueDataSnapshot
) {
  return evaluateRecordBookPublication({
    permissions:
      getHistoricalAccessPolicy().permissions,

    source: snapshot.source,
    status: snapshot.status,
    verified: snapshot.verified,

    publicationAuthorized:
      snapshot.publicationAuthorized,

    coveragePercentage:
      snapshot.coveragePercentage,

    recordsAvailable:
      snapshot.records !== null,
  });
}

export function getPublishableLeagueRecords(
  snapshot: LeagueDataSnapshot
): LeagueHistoricalRecords | null {

  const review =
    getRecordBookPublicationReview(snapshot);

  if (!review.allowed) {
    return null;
  }

  return snapshot.records;
}
