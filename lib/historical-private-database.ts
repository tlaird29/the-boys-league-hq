
import {
  createCareerRecordPrivateTransport,
  CAREER_PUBLICATION_QUERY,
  type CareerRecordQueryExecutor,
} from "./career-record-private-transport";

import {
  createPrivateManagerTrophyLoader,
  TROPHY_ARCHIVE_QUERY,
  type TrophyArchiveQueryExecutor,
} from "./manager-trophy-private-transport";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

import type {
  CareerRecordDatabaseLoader,
} from "./career-record-database-reader";

import type {
  ManagerTrophyArchiveLoader,
} from "./manager-trophy-profile-provider";

export type HistoricalDatabaseExecutor = (
  statement: string
) => Promise<{
  rows: readonly Record<string, unknown>[];
}>;

export type HistoricalPrivateDatabase = {

  enabled: boolean;

  careerRecords?: CareerRecordDatabaseLoader;

  trophyArchive?: ManagerTrophyArchiveLoader;
};

export function historicalDatabaseAccessAllowed(
  permissions: HistoricalPermissions
): boolean {

  return (
    permissions.personalRetrieval === true &&
    permissions.historicalRetention === true &&
    permissions.calculatedStatisticsRetention === true &&
    permissions.automaticImport === true &&
    permissions.leaguePublication === true
  );
}

export function createHistoricalPrivateDatabase(
  permissions: HistoricalPermissions,
  execute?: HistoricalDatabaseExecutor
): HistoricalPrivateDatabase {

  if (
    !historicalDatabaseAccessAllowed(
      permissions
    ) ||
    !execute
  ) {

    return {
      enabled: false,
    };
  }

  const careerExecutor:
    CareerRecordQueryExecutor =
      async statement => {

        if (
          statement !== CAREER_PUBLICATION_QUERY
        ) {
          throw new Error(
            "Unexpected career records query."
          );
        }

        const result =
          await execute(statement);

        if (
          !result ||
          !Array.isArray(result.rows)
        ) {
          throw new Error(
            "Invalid historical database response."
          );
        }

        return {
          rows: result.rows.map(row => {

            if (
              !row ||
              !Object.prototype.hasOwnProperty.call(
                row,
                "publication"
              ) ||
              row.publication === undefined
            ) {
              throw new Error(
                "Missing career publication."
              );
            }

            return {
              publication: row.publication,
            };
          }),
        };
      };

  const trophyExecutor:
    TrophyArchiveQueryExecutor =
      async statement => {

        if (
          statement !== TROPHY_ARCHIVE_QUERY
        ) {
          throw new Error(
            "Unexpected Trophy Case query."
          );
        }

        const result =
          await execute(statement);

        if (
          !result ||
          !Array.isArray(result.rows)
        ) {
          throw new Error(
            "Invalid historical database response."
          );
        }

        return {
          rows: result.rows.map(row => {

            if (
              !row ||
              !Object.prototype.hasOwnProperty.call(
                row,
                "archive"
              ) ||
              row.archive === undefined
            ) {
              throw new Error(
                "Missing Trophy Case archive."
              );
            }

            return {
              archive: row.archive,
            };
          }),
        };
      };

  return {

    enabled: true,

    careerRecords:
      createCareerRecordPrivateTransport(
        careerExecutor
      ),

    trophyArchive:
      createPrivateManagerTrophyLoader(
        true,
        trophyExecutor
      ),
  };
}
