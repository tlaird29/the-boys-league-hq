
import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import {
  readManagerTrophyArchive,
} from "./manager-trophy-archive-reader";

import {
  verifyHistoricalArchiveCoverage,
} from "./historical-archive-coverage";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

import type {
  HistoricalAutomationExecutor,
} from "./historical-automation-database";

export const HISTORICAL_INGESTION_QUERY =
  "SELECT public.stage_verified_historical_source($1::bigint, $2::integer, $3::text, $4::jsonb) AS revision";

export type HistoricalSourceIngestionInput = {

  permissions: HistoricalPermissions;

  authorizationReference: string;

  expectedRevision: number;

  lastCompletedSeason: number;

  archive: unknown;
};

export type HistoricalSourceIngestionResult = {

  status:
    | "blocked"
    | "needs-review"
    | "unchanged"
    | "staged"
    | "failed";

  revision: number | null;

  databaseWrites: number;

  issues: string[];
};

function result(
  status: HistoricalSourceIngestionResult["status"],
  issues: string[] = [],
  revision: number | null = null,
  databaseWrites = 0
): HistoricalSourceIngestionResult {

  return {

    status,

    revision,

    databaseWrites,

    issues,
  };
}

export async function ingestHistoricalSource(
  input: HistoricalSourceIngestionInput,
  execute?: HistoricalAutomationExecutor
): Promise<HistoricalSourceIngestionResult> {

  if (

    !historicalDatabaseAccessAllowed(
      input.permissions
    )

  ) {

    return result(

      "blocked",

      ["Historical ingestion is unauthorized."]
    );
  }

  if (

    typeof input.authorizationReference
      !== "string" ||

    !input.authorizationReference.trim() ||

    !Number.isSafeInteger(
      input.expectedRevision
    ) ||

    input.expectedRevision < 0 ||

    !Number.isInteger(
      input.lastCompletedSeason
    ) ||

    input.lastCompletedSeason < 2020 ||

    input.lastCompletedSeason > 2100

  ) {

    return result(

      "needs-review",

      ["Invalid historical ingestion configuration."]
    );
  }

  try {

    const verified =
      await readManagerTrophyArchive(

        true,

        async () => input.archive
      );

    if (

      verified.status !== "verified" ||

      !verified.archive

    ) {

      return result(

        "needs-review",

        ["Historical archive validation failed."]
      );
    }

    const coverage =
      verifyHistoricalArchiveCoverage(

        verified.archive,

        input.lastCompletedSeason
      );

    if (!coverage.complete) {

      return result(

        "needs-review",

        coverage.issues
      );
    }

    if (!execute) {

      return result(

        "failed",

        ["Historical ingestion database unavailable."]
      );
    }

    const response =
      await execute(

        HISTORICAL_INGESTION_QUERY,

        [

          input.expectedRevision,

          input.lastCompletedSeason,

          input.authorizationReference.trim(),

          JSON.stringify(verified.archive),
        ]
      );

    if (

      !response ||

      !Array.isArray(response.rows) ||

      response.rows.length !== 1

    ) {

      return result(

        "failed",

        ["Invalid historical ingestion response."]
      );
    }

    const rawRevision =
      response.rows[0]?.revision;

    const revision =

      typeof rawRevision === "number"

        ? rawRevision

        : typeof rawRevision === "string" &&

          /^[1-9]\d*$/.test(rawRevision)

          ? Number(rawRevision)

          : NaN;

    if (

      !Number.isSafeInteger(revision) ||

      revision <= 0 ||

      revision < input.expectedRevision

    ) {

      return result(

        "failed",

        ["Invalid historical ingestion revision."]
      );
    }

    if (
      revision === input.expectedRevision
    ) {

      return result(

        "unchanged",

        [],

        revision
      );
    }

    return result(

      "staged",

      [],

      revision,

      1
    );

  } catch {

    return result(

      "failed",

      ["Historical source ingestion failed."]
    );
  }
}
