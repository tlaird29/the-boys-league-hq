
import "server-only";

import {
  Pool,
} from "pg";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import {
  HISTORICAL_REFRESH_SCHEDULE,
} from "./historical-refresh-schedule";

import {
  HISTORICAL_AUTOMATION_QUERIES,
  type HistoricalAutomationExecutor,
} from "./historical-automation-database";

import {
  HISTORICAL_QUEUE_QUERIES,
} from "./historical-refresh-queue";

import {
  HISTORICAL_SOURCE_QUERIES,
} from "./historical-refresh-data-provider";

import {
  LEASED_TROPHY_PUBLICATION_QUERY,
} from "./historical-leased-publication";

import type {
  TrophyPublicationExecutor,
} from "./manager-trophy-publication";

let pool: Pool | undefined;

const permittedQueries =
  new Map<string, number>([

    [HISTORICAL_AUTOMATION_QUERIES.claim, 2],

    [HISTORICAL_AUTOMATION_QUERIES.finish, 4],

    [HISTORICAL_AUTOMATION_QUERIES.approvals, 0],

    [HISTORICAL_QUEUE_QUERIES.pending, 0],

    [HISTORICAL_QUEUE_QUERIES.complete, 3],

    [HISTORICAL_SOURCE_QUERIES.source, 1],

    [HISTORICAL_SOURCE_QUERIES.published, 1],

    [LEASED_TROPHY_PUBLICATION_QUERY, 7],
  ]);

function runtimeEnabled(): boolean {

  const policy =
    getHistoricalAccessPolicy();

  return (

    policy.historicalRecordPublicationAllowed &&

    historicalDatabaseAccessAllowed(
      policy.permissions
    ) &&

    HISTORICAL_REFRESH_SCHEDULE
      .productionEnabled &&

    process.env.HISTORICAL_DATABASE_ENABLED ===
      "true"
  );
}

function getConnectionString():
  string | undefined {

  const value =
    process.env.HISTORICAL_PUBLISHER_DATABASE_URL
      ?.trim();

  if (!value) {

    return undefined;
  }

  try {

    const parsed =
      new URL(value);

    if (

      parsed.protocol !== "postgres:" &&

      parsed.protocol !== "postgresql:"

    ) {

      return undefined;
    }

    if (

      !parsed.hostname ||

      !parsed.username ||

      !parsed.password ||

      parsed.search

    ) {

      return undefined;
    }

    if (

      value ===
        process.env.HISTORICAL_DATABASE_URL?.trim() ||

      value ===
        process.env.HISTORICAL_APPROVAL_DATABASE_URL?.trim()

    ) {

      return undefined;
    }

    return value;

  } catch {

    return undefined;
  }
}

function getPool(
  connectionString: string
): Pool {

  if (!pool) {

    const certificate =
      process.env.HISTORICAL_DATABASE_CA
        ?.replace(/\\n/g, "\n")
        .trim();

    pool = new Pool({

      connectionString,

      max: 1,

      idleTimeoutMillis: 10000,

      connectionTimeoutMillis: 5000,

      statement_timeout: 10000,

      query_timeout: 12000,

      application_name:
        "the-boys-league-hq-historical-publisher",

      ssl: {

        rejectUnauthorized: true,

        ...(certificate
          ? { ca: certificate }
          : {}),
      },
    });

    pool.on("error", () => {

      console.error(
        "Historical publisher database connection error."
      );
    });
  }

  return pool;
}

export type HistoricalPublisherDatabaseRuntime = {

  automationExecutor:
    HistoricalAutomationExecutor;

  publicationExecutor:
    TrophyPublicationExecutor;
};

export function getHistoricalPublisherDatabaseRuntime():
  HistoricalPublisherDatabaseRuntime | null {

  if (!runtimeEnabled()) {

    return null;
  }

  const connectionString =
    getConnectionString();

  if (!connectionString) {

    return null;
  }

  const execute:
    HistoricalAutomationExecutor =
      async (statement, parameters) => {

        if (!runtimeEnabled()) {

          throw new Error(
            "Historical publisher is disabled."
          );
        }

        const parameterCount =
          permittedQueries.get(statement);

        if (

          parameterCount === undefined ||

          parameters.length !== parameterCount

        ) {

          throw new Error(
            "Historical publisher query is not permitted."
          );
        }

        try {

          const response =
            await getPool(
              connectionString
            ).query<Record<string, unknown>>(

              statement,

              [...parameters]
            );

          return {

            rows: response.rows,
          };

        } catch {

          throw new Error(
            "Historical publisher database operation failed."
          );
        }
      };

  const publicationExecutor:
    TrophyPublicationExecutor =
      async (statement, parameters) => {

        if (

          statement !==
            LEASED_TROPHY_PUBLICATION_QUERY

        ) {

          throw new Error(
            "Publication requires a valid execution lease."
          );
        }

        const response =
          await execute(

            statement,

            parameters
          );

        return {

          rows: response.rows.map(row => ({

            revision: row.revision,
          })),
        };
      };

  return {

    automationExecutor: execute,

    publicationExecutor,
  };
}