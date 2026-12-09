
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  HISTORICAL_REFRESH_SCHEDULE,
} from "./historical-refresh-schedule";

import {
  getHistoricalIngestionDatabaseRuntime,
} from "./historical-ingestion-database-runtime";

import {
  ingestHistoricalSource,
  type HistoricalSourceIngestionResult,
} from "./historical-source-ingestion";

export type HistoricalIngestionCandidate = {

  expectedRevision: number;

  lastCompletedSeason: number;

  archive: unknown;
};

export type HistoricalIngestionCandidateLoader =
  () => Promise<HistoricalIngestionCandidate>;

export async function runHistoricalSourceIngestion(
  loadCandidate?: HistoricalIngestionCandidateLoader
): Promise<HistoricalSourceIngestionResult> {

  const policy =
    getHistoricalAccessPolicy();

  if (

    !policy.historicalRecordPublicationAllowed ||

    !HISTORICAL_REFRESH_SCHEDULE.productionEnabled ||

    process.env.HISTORICAL_DATABASE_ENABLED !==
      "true"

  ) {

    return {

      status: "blocked",

      revision: null,

      databaseWrites: 0,

      issues: [

        "Historical production ingestion is disabled.",
      ],
    };
  }

  if (!loadCandidate) {

    return {

      status: "failed",

      revision: null,

      databaseWrites: 0,

      issues: [

        "Verified historical candidate loader unavailable.",
      ],
    };
  }

  const authorizationReference =
    process.env.HISTORICAL_AUTHORIZATION_REFERENCE
      ?.trim();

  if (!authorizationReference) {

    return {

      status: "failed",

      revision: null,

      databaseWrites: 0,

      issues: [

        "Historical authorization reference unavailable.",
      ],
    };
  }

  const execute =
    getHistoricalIngestionDatabaseRuntime();

  if (!execute) {

    return {

      status: "failed",

      revision: null,

      databaseWrites: 0,

      issues: [

        "Historical ingestion database unavailable.",
      ],
    };
  }

  try {

    const candidate =
      await loadCandidate();

    return await ingestHistoricalSource(

      {

        permissions:
          policy.permissions,

        authorizationReference,

        expectedRevision:
          candidate.expectedRevision,

        lastCompletedSeason:
          candidate.lastCompletedSeason,

        archive:
          candidate.archive,
      },

      execute
    );

  } catch {

    console.error(
      "Historical source ingestion failed."
    );

    return {

      status: "failed",

      revision: null,

      databaseWrites: 0,

      issues: [

        "Historical source ingestion failed.",
      ],
    };
  }
}
