
import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import {
  refreshManagerTrophyArchive,
  type ManagerTrophyArchive,
} from "./manager-trophy-refresh";

import {
  verifyHistoricalArchiveCoverage,
} from "./historical-archive-coverage";

import {
  verifyHistoricalAwardApprovals,
  type HistoricalAwardApproval,
} from "./historical-award-approval-evidence";

import {
  publishManagerTrophyArchive,
  type TrophyPublicationExecutor,
} from "./manager-trophy-publication";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

export type HistoricalRefreshInput = {

  permissions: HistoricalPermissions;

  authorizationReference: string;

  lastCompletedSeason: number;

  commissionerId: string;
};

export type HistoricalRefreshDependencies = {

  loadExisting: () => Promise<{
    revision: number;
    archive: ManagerTrophyArchive;
  }>;

  loadIncoming: () => Promise<
    Partial<ManagerTrophyArchive>
  >;

  loadApprovals: () => Promise<
    readonly HistoricalAwardApproval[]
  >;

  execute: TrophyPublicationExecutor;
};

export type HistoricalRefreshResult = {

  status:
    | "blocked"
    | "needs-review"
    | "awaiting-approval"
    | "unchanged"
    | "published"
    | "failed";

  revision: number | null;

  issues: string[];
};

export async function runHistoricalRefresh(
  input: HistoricalRefreshInput,
  dependencies?: HistoricalRefreshDependencies
): Promise<HistoricalRefreshResult> {

  if (
    !historicalDatabaseAccessAllowed(
      input.permissions
    )
  ) {

    return {
      status: "blocked",
      revision: null,
      issues: ["Historical publication is unauthorized."],
    };
  }

  if (
    !input.authorizationReference.trim() ||
    !input.commissionerId.trim() ||
    !Number.isInteger(
      input.lastCompletedSeason
    ) ||
    input.lastCompletedSeason < 2020 ||
    input.lastCompletedSeason > 2100
  ) {

    return {
      status: "needs-review",
      revision: null,
      issues: ["Invalid historical refresh configuration."],
    };
  }

  if (!dependencies) {

    return {
      status: "failed",
      revision: null,
      issues: ["Historical refresh dependencies unavailable."],
    };
  }

  try {

    const existing =
      await dependencies.loadExisting();

    if (
      !Number.isSafeInteger(
        existing.revision
      ) ||
      existing.revision < 0
    ) {

      return {
        status: "needs-review",
        revision: null,
        issues: ["Invalid published archive revision."],
      };
    }

    const incoming =
      await dependencies.loadIncoming();

    const refreshed =
      refreshManagerTrophyArchive(
        existing.archive,
        incoming,
        true
      );

    if (
      refreshed.status === "rejected" ||
      refreshed.status === "blocked"
    ) {

      return {
        status: "needs-review",
        revision: existing.revision,
        issues: ["Archive revision verification failed."],
      };
    }

    const coverage =
      verifyHistoricalArchiveCoverage(
        refreshed.archive,
        input.lastCompletedSeason
      );

    if (!coverage.complete) {

      return {
        status: "needs-review",
        revision: existing.revision,
        issues: coverage.issues,
      };
    }

    const approvals =
      await dependencies.loadApprovals();

    const approvalReview =
      verifyHistoricalAwardApprovals(
        refreshed.archive,
        approvals,
        input.commissionerId
      );

    if (!approvalReview.approved) {

      return {
        status: "awaiting-approval",
        revision: existing.revision,
        issues: approvalReview.issues,
      };
    }

    const publication =
      await publishManagerTrophyArchive(
        {
          permissions: input.permissions,

          authorizationReference:
            input.authorizationReference,

          expectedRevision:
            existing.revision,

          existing:
            existing.archive,

          incoming,

          coverageVerified: true,

          annualAwardsApproved: true,
        },

        dependencies.execute
      );

    return {

      status: publication.status,

      revision: publication.revision,

      issues:
        publication.status === "failed"
          ? ["Historical publication failed."]
          : [],
    };

  } catch {

    return {
      status: "failed",
      revision: null,
      issues: ["Historical refresh could not be completed."],
    };
  }
}
