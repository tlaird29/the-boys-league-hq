
import "server-only";

import {
  buildHistoricalFinaleQueue,
} from "./historical-finale-queue";

import {
  historicalFinaleRevision,
  historicalFinaleExecutionKey,
  type HistoricalFinaleExecutionIdentity,
} from "./historical-finale-execution-identity";

import {
  getHistoricalExecutionAccess,
} from "./historical-finale-execution-store";

import type {
  HistoricalFinaleEvidence,
} from "./historical-finale-progress";

export type HistoricalFinaleSourceEvidence =
  HistoricalFinaleEvidence & {
    verifiedSourceRevision: string | null;
    archiveContentRevision: string | null;
    documentaryProductionRevision: string | null;
  };

export function prepareHistoricalFinaleExecution(
  input: {
    currentSeason: number;
    evidence:
      readonly HistoricalFinaleSourceEvidence[];
  }
) {
  const restrictions = {
    executionPerformed: false,
    historicalNewsletterJobs: 0,
    databaseWrites: 0,
    yahooRequests: 0,
    aiRequests: 0,
    renderingRequests: 0,
    emailsSent: 0,
    amountSpentCents: 0,
  } as const;

  function blocked(reason: string) {
    return {
      status: "blocked" as const,
      reason,
      identity: null,
      executionKey: null,
      ...restrictions,
    };
  }

  const queue =
    buildHistoricalFinaleQueue(input);

  if (queue.status === "blocked") {
    return blocked(
      queue.blockers.join("; ")
    );
  }

  const next = queue.nextAction;

  if (!next || !next.action) {
    return {
      status: "no-action" as const,
      reason:
        "No eligible historical finale action.",
      identity: null,
      executionKey: null,
      ...restrictions,
    };
  }

  const evidence = input.evidence.find(
    row => row.season === next.season
  );

  if (
    !evidence ||
    !evidence.verifiedSourceRevision?.trim()
  ) {
    return blocked(
      "Verified source revision is required."
    );
  }

  const references: Array<string | null> = [
    evidence.verifiedSourceRevision,
  ];

  switch (next.action) {

    case "generate-awards":
      break;

    case "publish-approved-awards":
      references.push(
        evidence.awardRevision,
        evidence.approvedAwardRevision
      );
      break;

    case "prepare-archive":
      references.push(
        evidence.publishedAwardRevision
      );
      break;

    case "produce-documentary":
      references.push(
        evidence.publishedAwardRevision,
        evidence.archiveContentRevision,
        evidence.documentaryProductionRevision
      );
      break;

    case "publish-approved-documentary":
      references.push(
        evidence.publishedAwardRevision,
        evidence.archiveContentRevision,
        evidence.approvedDocumentaryRevision,
        evidence.approvedDocumentaryAssetHash
      );
      break;
  }

  if (
    references.some(
      reference =>
        typeof reference !== "string" ||
        reference.trim().length === 0
    )
  ) {
    return blocked(
      "Required production revisions are missing."
    );
  }

  try {
    const identity:
      HistoricalFinaleExecutionIdentity = {
        season: next.season,
        action: next.action,
        inputRevision:
          historicalFinaleRevision(
            references as string[]
          ),
      };

    const executionKey =
      historicalFinaleExecutionKey(identity);

    const access =
      getHistoricalExecutionAccess(identity);

    return {
      status: "prepared" as const,

      reason: access.executionAllowed
        ? "Execution identity prepared."
        : "Execution prepared for review; production remains disabled.",

      identity,
      executionKey,

      executionAuthorized:
        access.executionAllowed,

      ...restrictions,
    };

  } catch {
    return blocked(
      "Unable to establish a valid execution identity."
    );
  }
}

export function getHistoricalFinaleExecutionStatus() {
  return {
    executionIdentityImplemented: true,
    databaseLockMigrationImplemented: true,
    executionStoreImplemented: true,
    revisionAwarePlanningImplemented: true,

    databaseMigrationAppliedVerified: false,
    trustedEvidenceLoaderConnected: false,
    executionWorkerConnected: false,
    documentaryRendererConnected: false,
    scheduledExecutionConnected: false,

    automaticRetryEnabled: false,
    uncertainExecutionRetryEnabled: false,
    historicalNewsletterBackfillEnabled: false,
    productionExecutionEnabled: false,
    maximumAutomaticSpendingCents: 0,
  };
}
