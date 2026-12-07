
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  evaluateHistoricalRecordAuthorization,
} from "./historical-record-authorization";

import {
  prepareCareerRecordSnapshot,
  type CareerRecordPreparationResult,
} from "./career-record-snapshot";

import type {
  HistoricalStorageReviewInput,
} from "./historical-storage-eligibility";

export function prepareProductionCareerRecords(
  input: Pick<
    HistoricalStorageReviewInput,
    "throughSeason" | "reconciliation" | "provenance"
  >
): CareerRecordPreparationResult {

  const policy = getHistoricalAccessPolicy();

  const authorization =
    evaluateHistoricalRecordAuthorization(
      policy.permissions
    );

  if (
    !policy.historicalRecordStorageAllowed ||
    !authorization.storageAllowed
  ) {
    return {
      prepared: false,
      status: "authorization-required",
      issues: authorization.storageIssues,
      payload: null,
      fingerprint: null,
      databaseWrites: 0,
      publicationAuthorized: false,
    };
  }

  return prepareCareerRecordSnapshot({
    throughSeason: input.throughSeason,
    reconciliation: input.reconciliation,
    provenance: input.provenance,

    permissions: {
      personalRetrieval:
        policy.permissions.personalRetrieval,

      historicalRetention:
        policy.permissions.historicalRetention,

      calculatedStatisticsRetention:
        policy.permissions.calculatedStatisticsRetention,

      automaticImport:
        policy.permissions.automaticImport,
    },
  });
}
