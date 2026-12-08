
import {
  createVerifiedTrophyArchiveLoader,
  type TrophyArchiveDatabaseLoader,
} from "./manager-trophy-archive-reader";

import type {
  ManagerTrophyArchiveLoader,
} from "./manager-trophy-profile-provider";

export const TROPHY_ARCHIVE_QUERY =
  "SELECT public.read_verified_manager_trophy_archive() AS archive";

export type TrophyArchiveQueryExecutor = (
  statement: string
) => Promise<{
  rows: readonly {
    archive: unknown;
  }[];
}>;

export function createTrophyArchivePrivateTransport(
  execute: TrophyArchiveQueryExecutor
): TrophyArchiveDatabaseLoader {

  return async () => {

    const result = await execute(
      TROPHY_ARCHIVE_QUERY
    );

    if (
      !result ||
      !Array.isArray(result.rows) ||
      result.rows.length !== 1
    ) {
      throw new Error(
        "Invalid Trophy Case archive response."
      );
    }

    const row = result.rows[0];

    if (
      !row ||
      !Object.prototype.hasOwnProperty.call(
        row,
        "archive"
      ) ||
      row.archive === undefined
    ) {
      throw new Error(
        "Trophy Case archive response is incomplete."
      );
    }

    return row.archive;
  };
}

export function createPrivateManagerTrophyLoader(
  publicationAuthorized: boolean,
  execute?: TrophyArchiveQueryExecutor
): ManagerTrophyArchiveLoader {

  const transport =
    publicationAuthorized === true && execute
      ? createTrophyArchivePrivateTransport(
          execute
        )
      : undefined;

  return createVerifiedTrophyArchiveLoader(
    publicationAuthorized,
    transport
  );
}
