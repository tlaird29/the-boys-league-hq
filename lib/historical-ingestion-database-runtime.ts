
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
  HISTORICAL_INGESTION_QUERY,
} from "./historical-source-ingestion";

import type {
  HistoricalAutomationExecutor,
} from "./historical-automation-database";

let pool: Pool | undefined;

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
    process.env.HISTORICAL_INGESTION_DATABASE_URL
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

      parsed.search ||

      parsed.hash

    ) {

      return undefined;
    }

    const otherConnections = [

      process.env.HISTORICAL_DATABASE_URL,

      process.env.HISTORICAL_PUBLISHER_DATABASE_URL,

      process.env.HISTORICAL_APPROVAL_DATABASE_URL,
    ];

    for (const connection of otherConnections) {

      if (!connection?.trim()) {

        continue;
      }

      const other =
        new URL(connection.trim());

      if (

        connection.trim() === value ||

        (

          other.hostname === parsed.hostname &&

          other.username === parsed.username
        )

      ) {

        return undefined;
      }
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
        "the-boys-league-hq-historical-ingestor",

      ssl: {

        rejectUnauthorized: true,

        ...(certificate
          ? { ca: certificate }
          : {}),
      },
    });

    pool.on("error", () => {

      console.error(
        "Historical ingestion database connection error."
      );
    });
  }

  return pool;
}

export function getHistoricalIngestionDatabaseRuntime():
  HistoricalAutomationExecutor | null {

  if (!runtimeEnabled()) {

    return null;
  }

  const connectionString =
    getConnectionString();

  if (!connectionString) {

    return null;
  }

  return async (statement, parameters) => {

    if (!runtimeEnabled()) {

      throw new Error(
        "Historical ingestion is disabled."
      );
    }

    if (

      statement !== HISTORICAL_INGESTION_QUERY ||

      parameters.length !== 4

    ) {

      throw new Error(
        "Historical ingestion query is not permitted."
      );
    }

    const client =
      await getPool(
        connectionString
      ).connect();

    try {

      await client.query("BEGIN");

      const roleCheck =
        await client.query<{

          allowed: boolean;

        }>(`

          SELECT (

            pg_has_role(

              current_user,

              'boys_historical_ingestor',

              'MEMBER'

            )

            AND NOT pg_has_role(

              current_user,

              'boys_historical_publisher',

              'MEMBER'

            )

            AND NOT pg_has_role(

              current_user,

              'boys_historical_reader',

              'MEMBER'

            )

            AND NOT pg_has_role(

              current_user,

              'boys_historical_approval_writer',

              'MEMBER'

            )

            AND NOT EXISTS (

              SELECT 1

              FROM pg_roles

              WHERE rolname = current_user

                AND (

                  rolsuper

                  OR rolcreaterole

                  OR rolcreatedb

                  OR rolbypassrls

                  OR rolreplication
                )
            )

          ) AS allowed

        `);

      if (
        roleCheck.rows[0]?.allowed !== true
      ) {

        throw new Error(
          "Historical ingestion database role is invalid."
        );
      }

      const response =
        await client.query<Record<string, unknown>>(

          statement,

          [...parameters]
        );

      await client.query("COMMIT");

      return {

        rows: response.rows,
      };

    } catch {

      try {

        await client.query("ROLLBACK");

      } catch {

        client.release(true);

        throw new Error(
          "Historical ingestion transaction failed."
        );
      }

      throw new Error(
        "Historical ingestion database operation failed."
      );

    } finally {

      // A connection destroyed during rollback must
      // not be returned to the connection pool twice.

      try {

        client.release();

      } catch {

        // Connection already released.
      }
    }
  };
}
