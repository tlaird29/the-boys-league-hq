
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  HISTORICAL_FINALE_POLICY,
} from "./historical-finale-policy";

import {
  buildHistoricalFinaleQueue,
} from "./historical-finale-queue";

import type {
  HistoricalFinaleEvidence,
} from "./historical-finale-progress";

export function getHistoricalFinalePlanningStatus() {
  const access =
    getHistoricalAccessPolicy();

  return {
    firstSeason:
      HISTORICAL_FINALE_POLICY.firstSeason,

    historicalAwardsBackfillEnabled: true,
    historicalArchiveBackfillEnabled: true,
    historicalDocumentaryBackfillEnabled: true,

    historicalNewsletterBackfillEnabled: false,

    historicalStorageAuthorized:
      access.historicalRecordStorageAllowed,

    historicalPublicationAuthorized:
      access.historicalRecordPublicationAllowed,

    documentaryProductionAuthorized:
      access.documentaryProductionAllowed,

    documentaryPublicationAuthorized:
      access.documentaryPublicationAllowed,

    awardApprovalRequired: true,
    finalVideoApprovalRequired: true,

    historicalQueuePlannerImplemented: true,
    revisionTrackingImplemented: true,
    duplicateSeasonDetectionImplemented: true,

    trustedEvidenceLoaderConnected: false,
    durableExecutionLockConnected: false,
    automaticRenderingConnected: false,
    scheduledExecutionConnected: false,

    productionExecutionEnabled: false,
    maximumAutomaticSpendingCents: 0,
  };
}

export function planAuthorizedHistoricalFinales(
  input: {
    currentSeason: number;
    evidence: readonly HistoricalFinaleEvidence[];
  }
) {
  const status =
    getHistoricalFinalePlanningStatus();

  const restrictions = {
    historicalNewsletterJobs: 0,
    databaseWrites: 0,
    yahooRequests: 0,
    aiRequests: 0,
    renderingRequests: 0,
    emailsSent: 0,
    amountSpentCents: 0,
    executionPerformed: false,
    productionExecutionEnabled: false,
  } as const;

  if (
    !status.historicalStorageAuthorized ||
    !status.historicalPublicationAuthorized
  ) {
    return {
      status: "authorization-required" as const,
      blockers: [
        "Historical storage and publication authorization is required.",
      ],
      queue: null,
      nextAction: null,
      ...restrictions,
    };
  }

  const queue =
    buildHistoricalFinaleQueue(input);

  if (queue.status === "blocked") {
    return {
      status: "blocked" as const,
      blockers: queue.blockers,
      queue,
      nextAction: null,
      ...restrictions,
    };
  }

  const nextAction = queue.entries.find(entry => {

    if (!entry.action) {
      return false;
    }

    if (
      entry.action === "produce-documentary"
    ) {
      return (
        status.documentaryProductionAuthorized &&
        queue.activeDocumentaries <
          HISTORICAL_FINALE_POLICY
            .maximumConcurrentDocumentaries
      );
    }

    if (
      entry.action === "publish-approved-documentary"
    ) {
      return status.documentaryPublicationAuthorized;
    }

    return true;
  }) ?? null;

  return {
    status: "planned" as const,
    blockers: [],
    queue,
    nextAction,
    ...restrictions,
  };
}
