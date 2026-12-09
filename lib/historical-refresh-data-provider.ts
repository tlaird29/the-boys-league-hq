
import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import {
  emptyManagerTrophyArchive,
  type ManagerTrophyArchive,
} from "./manager-trophy-refresh";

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

import type {
  HistoricalScheduledDataProviders,
} from "./historical-scheduled-configuration";

export const HISTORICAL_SOURCE_QUERIES =
  Object.freeze({

    source:
      "SELECT public.read_historical_refresh_source($1::text) AS source",

    published:
      "SELECT public.read_published_trophy_revision($1::text) AS publication",
  });

function isRecord(
  value: unknown
): value is Record<string, unknown> {

  return (

    value !== null &&

    typeof value === "object" &&

    !Array.isArray(value)
  );
}

function readRevision(
  value: unknown
): number {

  const revision =
    typeof value === "number"

      ? value

      : typeof value === "string" &&
        /^[1-9]\d*$/.test(value)

        ? Number(value)

        : NaN;

  if (

    !Number.isSafeInteger(revision) ||

    revision <= 0

  ) {

    throw new Error(
      "Invalid historical source revision."
    );
  }

  return revision;
}

async function verifyArchive(
  value: unknown
): Promise<ManagerTrophyArchive> {

  const result =
    await readManagerTrophyArchive(

      true,

      async () => value
    );

  if (

    result.status !== "verified" ||

    !result.archive

  ) {

    throw new Error(
      "Historical source archive failed validation."
    );
  }

  return result.archive;
}

export function createHistoricalRefreshDataProviders(
  permissions: HistoricalPermissions,
  authorizationReference: string,
  execute: HistoricalAutomationExecutor
): HistoricalScheduledDataProviders {

  function assertAuthorized() {

    if (

      !historicalDatabaseAccessAllowed(
        permissions
      ) ||

      !authorizationReference.trim()

    ) {

      throw new Error(
        "Historical source access is unauthorized."
      );
    }
  }

  async function readValue(
    statement: string,
    field: string
  ): Promise<unknown> {

    assertAuthorized();

    const response =
      await execute(

        statement,

        [authorizationReference.trim()]
      );

    if (

      !response ||

      !Array.isArray(response.rows) ||

      response.rows.length !== 1 ||

      !Object.prototype.hasOwnProperty.call(

        response.rows[0],

        field
      )

    ) {

      throw new Error(
        "Invalid historical source response."
      );
    }

    return response.rows[0][field];
  }

  async function loadSource() {

    const value =
      await readValue(

        HISTORICAL_SOURCE_QUERIES.source,

        "source"
      );

    if (!isRecord(value)) {

      throw new Error(
        "Verified historical source unavailable."
      );
    }

    const sourceRevision =
      readRevision(value.sourceRevision);

    const lastCompletedSeason =
      value.lastCompletedSeason;

    if (

      typeof lastCompletedSeason !== "number" ||

      !Number.isInteger(lastCompletedSeason) ||

      lastCompletedSeason < 2020 ||

      lastCompletedSeason > 2100

    ) {

      throw new Error(
        "Invalid historical season coverage."
      );
    }

    const archive =
      await verifyArchive(value.archive);

    const coverage =
      verifyHistoricalArchiveCoverage(

        archive,

        lastCompletedSeason
      );

    if (!coverage.complete) {

      throw new Error(
        "Historical source coverage is incomplete."
      );
    }

    return {

      sourceRevision,

      lastCompletedSeason,

      archive,
    };
  }

  let sourcePromise:
    ReturnType<typeof loadSource> | undefined;

  function getSource() {

    assertAuthorized();

    if (!sourcePromise) {

      sourcePromise = loadSource();
    }

    return sourcePromise;
  }

  return {

    getLastCompletedSeason: async () => {

      const source =
        await getSource();

      return source.lastCompletedSeason;
    },

    loadIncoming: async () => {

      const source =
        await getSource();

      return source.archive;
    },

    loadExisting: async () => {

      const value =
        await readValue(

          HISTORICAL_SOURCE_QUERIES.published,

          "publication"
        );

      if (value === null) {

        return {

          revision: 0,

          archive:
            emptyManagerTrophyArchive(),
        };
      }

      if (!isRecord(value)) {

        throw new Error(
          "Invalid published historical archive."
        );
      }

      return {

        revision:
          readRevision(value.revision),

        archive:
          await verifyArchive(value.archive),
      };
    },
  };
}
