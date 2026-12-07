
import {
  evaluateHistoricalRecordAuthorization,
  type HistoricalRecordPermissions,
} from "./historical-record-authorization";

import {
  verifyCareerRecordSnapshot,
} from "./career-record-verification";

import type {
  CareerRecordPayload,
} from "./career-record-snapshot";

import type {
  LeagueDataSnapshot,
} from "./league-data-provider";

export type CareerRecordPublicationEvidence = {
  permissions: HistoricalRecordPermissions;
  payload: CareerRecordPayload;
  fingerprint: string;
  source: "yahoo" | "synthetic" | "unverified";
  status: "draft" | "verified" | "published" | "superseded";
  commissionerApproved: boolean;
  authorizationReference: string;
};

export function reviewCareerRecordPublication(
  evidence: CareerRecordPublicationEvidence
) {
  const authorization =
    evaluateHistoricalRecordAuthorization(
      evidence.permissions
    );

  const issues = [
    ...authorization.publicationIssues,
  ];

  if (evidence.source !== "yahoo") {
    issues.push("Trusted Yahoo provenance is required.");
  }

  if (evidence.status !== "published") {
    issues.push("Snapshot is not published.");
  }

  if (evidence.commissionerApproved !== true) {
    issues.push("Commissioner approval is required.");
  }

  if (
    typeof evidence.authorizationReference !== "string" ||
    !evidence.authorizationReference.trim()
  ) {
    issues.push("Authorization evidence is missing.");
  }

  const verification = verifyCareerRecordSnapshot(
    evidence.payload,
    evidence.fingerprint
  );

  issues.push(...verification.issues);

  return {
    allowed: issues.length === 0,
    issues: [...new Set(issues)],
  };
}

export function adaptCareerRecordPublication(
  evidence: CareerRecordPublicationEvidence
): LeagueDataSnapshot | null {

  const review =
    reviewCareerRecordPublication(evidence);

  if (!review.allowed) {
    return null;
  }

  const payload = evidence.payload;

  return {
    status: "verified",
    source: "yahoo",
    verified: true,
    publicationAuthorized: true,

    throughSeason: payload.throughSeason,

    seasonsVerified: payload.seasonsVerified,

    matchupsVerified: payload.matchupsVerified,

    completedChampionships:
      payload.completedChampionships,

    excludedConsolationMatchups:
      payload.excludedConsolationMatchups,

    coveragePercentage:
      payload.coveragePercentage,

    records: structuredClone(payload.records),

    issues: [],

    message:
      "Historical records verified and approved for publication.",
  };
}
