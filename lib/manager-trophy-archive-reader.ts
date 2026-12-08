
import {
  refreshManagerTrophyArchive,
  emptyManagerTrophyArchive,
  type ManagerTrophyArchive,
} from "./manager-trophy-refresh";

export type TrophyArchiveReadResult = {
  status:
    | "authorization-required"
    | "awaiting-data"
    | "needs-review"
    | "verified";

  archive: ManagerTrophyArchive | null;
};

export type TrophyArchiveDatabaseLoader =
  () => Promise<unknown>;

function isRecord(
  value: unknown
): value is Record<string, unknown> {

  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

export async function readManagerTrophyArchive(
  publicationAuthorized: boolean,
  loader?: TrophyArchiveDatabaseLoader
): Promise<TrophyArchiveReadResult> {

  if (publicationAuthorized !== true) {

    return {
      status: "authorization-required",
      archive: null,
    };
  }

  if (!loader) {

    return {
      status: "awaiting-data",
      archive: null,
    };
  }

  try {

    const payload = await loader();

    if (payload === null) {

      return {
        status: "awaiting-data",
        archive: null,
      };
    }

    if (
      !isRecord(payload) ||
      !Array.isArray(payload.weekly) ||
      !Array.isArray(payload.annual) ||
      !Array.isArray(payload.superlatives)
    ) {

      return {
        status: "needs-review",
        archive: null,
      };
    }

    const archive =
      payload as unknown as ManagerTrophyArchive;

    const verified =
      refreshManagerTrophyArchive(
        archive,
        {},
        true
      );

    if (verified.status !== "unchanged") {

      return {
        status: "needs-review",
        archive: null,
      };
    }

    return {
      status: "verified",
      archive: verified.archive,
    };

  } catch {

    return {
      status: "needs-review",
      archive: null,
    };
  }
}

export function createVerifiedTrophyArchiveLoader(
  publicationAuthorized: boolean,
  loader?: TrophyArchiveDatabaseLoader
): () => Promise<ManagerTrophyArchive> {

  return async () => {

    const result =
      await readManagerTrophyArchive(
        publicationAuthorized,
        loader
      );

    if (
      result.status === "verified" &&
      result.archive
    ) {
      return result.archive;
    }

    if (
      result.status === "awaiting-data"
    ) {
      return emptyManagerTrophyArchive();
    }

    throw new Error(
      "Trophy archive unavailable or unauthorized."
    );
  };
}
