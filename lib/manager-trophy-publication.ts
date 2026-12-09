
import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import {
  refreshManagerTrophyArchive,
  type ManagerTrophyArchive,
} from "./manager-trophy-refresh";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

export const TROPHY_PUBLICATION_QUERY =
  "SELECT public.publish_verified_manager_trophy_archive($1::bigint, $2::text, $3::jsonb, $4::boolean, $5::boolean) AS revision";

export type TrophyPublicationExecutor = (
  statement: string,
  parameters: readonly unknown[]
) => Promise<{
  rows: readonly {
    revision: unknown;
  }[];
}>;

export type TrophyPublicationInput = {

  permissions: HistoricalPermissions;

  authorizationReference: string;

  expectedRevision: number;

  existing: ManagerTrophyArchive;

  incoming: Partial<ManagerTrophyArchive>;

  coverageVerified: boolean;

  annualAwardsApproved: boolean;
};

export type TrophyPublicationResult = {

  status:
    | "blocked"
    | "awaiting-approval"
    | "needs-review"
    | "unchanged"
    | "published"
    | "failed";

  revision: number | null;

  databaseWrites: number;
};

function result(
  status: TrophyPublicationResult["status"],
  revision: number | null = null,
  databaseWrites = 0
): TrophyPublicationResult {

  return {
    status,
    revision,
    databaseWrites,
  };
}

export async function publishManagerTrophyArchive(
  input: TrophyPublicationInput,
  execute?: TrophyPublicationExecutor
): Promise<TrophyPublicationResult> {

  if (
    !historicalDatabaseAccessAllowed(
      input.permissions
    )
  ) {

    return result("blocked");
  }

  if (
    typeof input.authorizationReference !==
      "string" ||
    !input.authorizationReference.trim() ||
    !Number.isSafeInteger(
      input.expectedRevision
    ) ||
    input.expectedRevision < 0 ||
    input.coverageVerified !== true
  ) {

    return result("needs-review");
  }

  if (
    input.annualAwardsApproved !== true
  ) {

    return result("awaiting-approval");
  }

  try {

    const refreshed =
      refreshManagerTrophyArchive(
        input.existing,
        input.incoming,
        true
      );

    if (
      refreshed.status === "blocked" ||
      refreshed.status === "rejected"
    ) {

      return result("needs-review");
    }

    if (
      refreshed.archive.weekly.length === 0 &&
      refreshed.archive.annual.length === 0 &&
      refreshed.archive.superlatives.length === 0
    ) {

      return result("needs-review");
    }

    if (!execute) {

      return result("failed");
    }

    const response =
      await execute(
        TROPHY_PUBLICATION_QUERY,
        [
          input.expectedRevision,

          input.authorizationReference.trim(),

          JSON.stringify(
            refreshed.archive
          ),

          true,

          true,
        ]
      );

    if (
      !response ||
      !Array.isArray(response.rows) ||
      response.rows.length !== 1
    ) {

      return result("failed");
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

      return result("failed");
    }

    if (
      revision === input.expectedRevision
    ) {

      return result(
        "unchanged",
        revision
      );
    }

    return result(
      "published",
      revision,
      1
    );

  } catch {

    return result("failed");
  }
}
