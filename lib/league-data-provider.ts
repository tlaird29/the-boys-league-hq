
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  processHistoricalLeague,
  type HistoricalProcessingInput,
} from "./historical-processing";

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

  source:
    | "none"
    | "yahoo";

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

export async function getLeagueDataSnapshot():
  Promise<LeagueDataSnapshot> {
  const policy =
    getHistoricalAccessPolicy();

  if (
    !policy.permissions.personalRetrieval ||
    !policy.permissions.historicalRetention ||
    !policy.permissions.leaguePublication
  ) {
    return unavailableSnapshot(
      "authorization-required",

      "Official historical records are awaiting " +
      "authorized data integration."
    );
  }

  // A verified production source must be
  // connected before records can be returned.
  //
  // Do not substitute fictional records.

  return unavailableSnapshot(
    "awaiting-data",

    "Historical records are awaiting " +
    "verified source data."
  );
}

export function prepareHistoricalRecordSnapshot(
  input: HistoricalProcessingInput
): LeagueDataSnapshot {
  const policy =
    getHistoricalAccessPolicy();

  if (
    !policy.permissions.personalRetrieval ||
    !policy.permissions.historicalRetention ||
    !policy.permissions.leaguePublication
  ) {
    return unavailableSnapshot(
      "authorization-required",

      "Historical processing and publication " +
      "are not authorized."
    );
  }

  try {
    const result =
      processHistoricalLeague(input);

    const pipeline =
      result.pipeline;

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
              issue =>
                `${report.season}: ${issue}`
            )
        ),

        ...(pipeline?.reports.flatMap(
          report =>
            report.issues.map(
              issue =>
                `${report.season}: ${issue}`
            )
        ) ?? []),
      ];

      return unavailableSnapshot(
        "needs-review",

        "Historical verification is incomplete.",

        [...new Set(issues)]
      );
    }

    // Successful calculation does not itself
    // establish trusted Yahoo provenance or
    // authorize public release.

    return {
      status: "verified",

      source: "none",

      verified: true,

      publicationAuthorized: false,

      throughSeason:
        input.throughSeason,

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

      records:
        result.records,

      issues: [],

      message:
        "Historical calculations verified. " +
        "Trusted source verification and " +
        "publication approval remain required.",
    };

  } catch {
    return unavailableSnapshot(
      "needs-review",

      "Historical processing could not " +
      "be completed."
    );
  }
}

export function getPublishableLeagueRecords(
  snapshot: LeagueDataSnapshot
): LeagueHistoricalRecords | null {
  const policy =
    getHistoricalAccessPolicy();

  if (
    !policy.permissions.personalRetrieval ||
    !policy.permissions.historicalRetention ||
    !policy.permissions.leaguePublication ||
    snapshot.source !== "yahoo" ||
    snapshot.status !== "verified" ||
    snapshot.verified !== true ||
    snapshot.publicationAuthorized !== true ||
    snapshot.coveragePercentage !== 100 ||
    !snapshot.records
  ) {
    return null;
  }

  return snapshot.records;
}
