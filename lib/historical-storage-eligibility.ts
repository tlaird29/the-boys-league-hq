
import {
  validateHistoricalReconciliation,
} from "./historical-reconciliation-validation";

import type {
  HistoricalReconciliationResult,
} from "./historical-reconciliation-coordinator";

export type HistoricalStorageReviewInput = {
  throughSeason: number;

  permissions: {
    personalRetrieval: boolean;
    historicalRetention: boolean;
    calculatedStatisticsRetention: boolean;
    automaticImport: boolean;
  };

  provenance:
    | "synthetic"
    | "unverified"
    | "verified-yahoo";

  reconciliation:
    HistoricalReconciliationResult;
};

export type HistoricalStorageReview = {
  eligible: boolean;

  status:
    | "authorization-required"
    | "source-unverified"
    | "needs-review"
    | "eligible";

  issues: string[];

  publicationAuthorized: false;
};

export function evaluateHistoricalStorage(
  input: HistoricalStorageReviewInput
): HistoricalStorageReview {

  function blocked(
    status:
      | "authorization-required"
      | "source-unverified"
      | "needs-review",

    issues: string[]

  ): HistoricalStorageReview {

    return {
      eligible: false,
      status,
      issues,
      publicationAuthorized: false,
    };
  }

  const permissions =
    input.permissions;

  const authorizationIssues:
    string[] = [];

  if (
    permissions.personalRetrieval !== true
  ) {
    authorizationIssues.push(
      "Personal retrieval is not authorized."
    );
  }

  if (
    permissions.historicalRetention !== true
  ) {
    authorizationIssues.push(
      "Historical retention is not authorized."
    );
  }

  if (
    permissions.calculatedStatisticsRetention !== true
  ) {
    authorizationIssues.push(
      "Calculated statistics retention is not authorized."
    );
  }

  if (
    permissions.automaticImport !== true
  ) {
    authorizationIssues.push(
      "Automatic historical import is not authorized."
    );
  }

  if (authorizationIssues.length > 0) {
    return blocked(
      "authorization-required",
      authorizationIssues
    );
  }

  if (
    input.provenance !== "verified-yahoo"
  ) {
    return blocked(
      "source-unverified",
      [
        "Trusted historical source verification is required.",
      ]
    );
  }

  const reconciliationIssues =
    validateHistoricalReconciliation(
      input.reconciliation,
      input.throughSeason
    );

  if (
    reconciliationIssues.length > 0
  ) {
    return blocked(
      "needs-review",
      reconciliationIssues
    );
  }

  const processing =
    input.reconciliation.processing;

  const pipeline =
    processing?.pipeline;

  if (
    !processing?.records ||
    !pipeline?.verified ||
    pipeline.coveragePercentage !== 100
  ) {
    return blocked(
      "needs-review",
      [
        "Complete verified historical coverage is required.",
      ]
    );
  }

  if (
    pipeline.seasonsVerified !==
    input.reconciliation.seasonsPrepared
  ) {
    return blocked(
      "needs-review",
      [
        "Historical season verification totals do not match.",
      ]
    );
  }

  if (
    !Number.isInteger(
      pipeline.matchupsVerified
    ) ||
    pipeline.matchupsVerified <= 0
  ) {
    return blocked(
      "needs-review",
      [
        "Verified historical matchup evidence is required.",
      ]
    );
  }

  return {
    eligible: true,
    status: "eligible",
    issues: [],
    publicationAuthorized: false,
  };
}
