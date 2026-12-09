
import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import {
  fingerprintAnnualAwardEdition,
} from "./historical-award-approval-evidence";

import {
  buildAnnualTrophySource,
  type AnnualTrophyEdition,
} from "./manager-trophy-annual-source";

import type {
  HistoricalApprovalWriter,
} from "./historical-automation-database";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

export type CommissionerAwardApprovalRequest = {
  season: number;
  revision: number;
  fingerprint: string;
};

export type CommissionerAwardApprovalDependencies = {

  getVerifiedSession: () => Promise<{
    userId: string;
  } | null>;

  loadAwardEdition: (
    season: number,
    revision: number
  ) => Promise<{
    revision: number;
    edition: AnnualTrophyEdition;
  } | null>;

  writer: HistoricalApprovalWriter;

  enqueueRefresh: (
    request: CommissionerAwardApprovalRequest
  ) => Promise<void>;
};

export type CommissionerAwardApprovalResult = {

  status:
    | "blocked"
    | "unauthorized"
    | "invalid"
    | "stale"
    | "approved"
    | "failed";

  approvalRecorded: boolean;

  refreshQueued: boolean;
};

export async function approveHistoricalAwardEdition(
  permissions: HistoricalPermissions,
  commissionerId: string,
  request: CommissionerAwardApprovalRequest,
  dependencies: CommissionerAwardApprovalDependencies
): Promise<CommissionerAwardApprovalResult> {

  const result = (
    status: CommissionerAwardApprovalResult["status"],
    approvalRecorded = false,
    refreshQueued = false
  ): CommissionerAwardApprovalResult => ({
    status,
    approvalRecorded,
    refreshQueued,
  });

  if (
    !historicalDatabaseAccessAllowed(
      permissions
    )
  ) {

    return result("blocked");
  }

  try {

    const session =
      await dependencies.getVerifiedSession();

    if (
      !commissionerId.trim() ||
      !session ||
      session.userId !== commissionerId
    ) {

      return result("unauthorized");
    }

    if (
      !Number.isInteger(request.season) ||
      request.season < 2020 ||
      request.season > 2100 ||
      !Number.isSafeInteger(request.revision) ||
      request.revision <= 0 ||
      !/^[a-f0-9]{64}$/.test(
        request.fingerprint
      )
    ) {

      return result("invalid");
    }

    const draft =
      await dependencies.loadAwardEdition(
        request.season,
        request.revision
      );

    if (
      !draft ||
      draft.revision !== request.revision ||
      draft.edition.season !== request.season
    ) {

      return result("stale");
    }

    const fingerprint =
      fingerprintAnnualAwardEdition(
        draft.edition
      );

    if (
      fingerprint !== request.fingerprint
    ) {

      return result("stale");
    }

    const coverage =
      buildAnnualTrophySource(
        draft.edition
      );

    if (!coverage.complete) {

      return result("invalid");
    }

    const recorded =
      await dependencies.writer.record(
        request.season,
        request.revision,
        fingerprint,
        session.userId
      );

    if (!recorded) {

      return result("failed");
    }

    try {

      await dependencies.enqueueRefresh({
        season: request.season,
        revision: request.revision,
        fingerprint,
      });

      return result(
        "approved",
        true,
        true
      );

    } catch {

      // Preserve successful approval even if
      // the automatic refresh cannot be queued.

      return result(
        "approved",
        true,
        false
      );
    }

  } catch {

    return result("failed");
  }
}
