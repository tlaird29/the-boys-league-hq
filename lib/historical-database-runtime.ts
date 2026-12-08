
import "server-only";

import {
  Pool,
} from "pg";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  createHistoricalPrivateDatabase,
  historicalDatabaseAccessAllowed,
  type HistoricalDatabaseExecutor,
  type HistoricalPrivateDatabase,
} from "./historical-private-database";

import {
  CAREER_PUBLICATION_QUERY,
} from "./career-record-private-transport";

import {
  TROPHY_ARCHIVE_QUERY,
} from "./manager-trophy-private-transport";

let pool: Pool | undefined;

function getConnectionString():
  string | undefined {

  const value =
    process.env.HISTORICAL_DATABASE_URL
      ?.trim();

  if (!value) {
    return undefined;
  }

  try {

    const parsed = new URL(value);

    if (
      parsed.protocol !== "postgres:" &&
      parsed.protocol !== "postgresql:"
    ) {
      return undefined;
    }

    if (
      !parsed.hostname ||
      !parsed.username ||
      !parsed.password
    ) {
      return undefined;
    }

    // Prevent URL parameters from overriding
    // the runtime's TLS configuration.

    for (
      const parameter of [
        "sslmode",
        "sslcert",
        "sslkey",
        "sslrootcert",
        "ssl",
      ]
    ) {

      if (
        parsed.searchParams.has(parameter)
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

      max: 2,

      idleTimeoutMillis: 10000,

      connectionTimeoutMillis: 5000,

      statement_timeout: 10000,

      query_timeout: 12000,

      application_name:
        "the-boys-league-hq-historical-reader",

      ssl: {
        rejectUnauthorized: true,

        ...(certificate
          ? { ca: certificate }
          : {}),
      },
    });

    pool.on("error", () => {

      console.error(
        "Historical database connection error."
      );
    });
  }

  return pool;
}

function runtimeEnabled(): boolean {

  const policy =
    getHistoricalAccessPolicy();

  return (
    policy.historicalRecordPublicationAllowed &&
    historicalDatabaseAccessAllowed(
      policy.permissions
    ) &&
    process.env.HISTORICAL_DATABASE_ENABLED ===
      "true"
  );
}

export function getHistoricalDatabaseRuntime():
  HistoricalPrivateDatabase {

  const policy =
    getHistoricalAccessPolicy();

  if (!runtimeEnabled()) {

    return {
      enabled: false,
    };
  }

  const connectionString =
    getConnectionString();

  if (!connectionString) {

    return {
      enabled: false,
    };
  }

  const execute:
    HistoricalDatabaseExecutor =
      async statement => {

        if (!runtimeEnabled()) {

          throw new Error(
            "Historical database access is disabled."
          );
        }

        if (
          statement !== CAREER_PUBLICATION_QUERY &&
          statement !== TROPHY_ARCHIVE_QUERY
        ) {

          throw new Error(
            "Historical database query is not permitted."
          );
        }

        const client =
          await getPool(
            connectionString
          ).connect();

        try {

          await client.query(
            "BEGIN READ ONLY"
          );

          const result =
            await client.query<
              Record<string, unknown>
            >(statement);

          await client.query(
            "COMMIT"
          );

          return {
            rows: result.rows,
          };

        } catch {

          try {

            await client.query(
              "ROLLBACK"
            );

          } catch {

            client.release(true);

            throw new Error(
              "Historical database transaction failed."
            );
          }

          client.release();

          throw new Error(
            "Historical database read failed."
          );
        }
      };

  // The executor below handles successful
  // connection release independently.

  const safeExecute:
    HistoricalDatabaseExecutor =
      async statement => {

        if (!runtimeEnabled()) {

          throw new Error(
            "Historical database access is disabled."
          );
        }

        if (
          statement !== CAREER_PUBLICATION_QUERY &&
          statement !== TROPHY_ARCHIVE_QUERY
        ) {

          throw new Error(
            "Historical database query is not permitted."
          );
        }

        const client =
          await getPool(
            connectionString
          ).connect();

        let destroyConnection = false;

        try {

          await client.query(
            "BEGIN READ ONLY"
          );

          const result =
            await client.query<
              Record<string, unknown>
            >(statement);

          await client.query(
            "COMMIT"
          );

          return {
            rows: result.rows,
          };

        } catch {

          try {

            await client.query(
              "ROLLBACK"
            );

          } catch {

            destroyConnection = true;
          }

          throw new Error(
            "Historical database read failed."
          );

        } finally {

          client.release(
            destroyConnection
          );
        }
      };

  return createHistoricalPrivateDatabase(
    policy.permissions,
    safeExecute
  );
}
