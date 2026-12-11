import type {
  AnnualAwardReview,
} from "./annual-award-review";

import {
  validateAnnualAwardEvidence,
} from "./annual-award-evidence-validation";

export type AnnualAwardDatabaseRecord = {
  season: number;
  revision: number;
  status:
    | "awaiting-review"
    | "approved"
    | "published"
    | "superseded";
  source: "yahoo";
  authorization_reference: string;
  historical_coverage_verified: boolean;
  season_complete: boolean;
  review_payload: AnnualAwardReview;
  approved_by: string | null;
  approved_at: string | null;
  published_at: string | null;
};

export function verifyAnnualAwardDatabaseRecord(
  value: unknown,
  authorizationReference: string
): AnnualAwardDatabaseRecord | null {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      !authorizationReference.trim()
    ) {
      return null;
    }

    const record =
      value as AnnualAwardDatabaseRecord;

    const review =
      record.review_payload;

    if (
      record.source !== "yahoo" ||
      record.status !== "published" ||
      record.authorization_reference !==
        authorizationReference ||
      record.historical_coverage_verified !== true ||
      record.season_complete !== true ||
      !Number.isInteger(record.season) ||
      record.season < 2020 ||
      record.season > 2100 ||
      !Number.isSafeInteger(record.revision) ||
      record.revision <= 0 ||
      !review ||
      review.status !== "approved" ||
      review.season !== record.season ||
      review.revision !== record.revision ||
      !record.approved_by?.trim() ||
      review.approvedBy !== record.approved_by ||
      !Array.isArray(review.awards) ||
      !Array.isArray(review.issues) ||
      review.issues.length > 0
    ) {
      return null;
    }

    const approvedAt =
      Date.parse(record.approved_at ?? "");

    const publishedAt =
      Date.parse(record.published_at ?? "");

    const reviewApprovedAt =
      Date.parse(review.approvedAt ?? "");

    if (
      !Number.isFinite(approvedAt) ||
      !Number.isFinite(publishedAt) ||
      !Number.isFinite(reviewApprovedAt) ||
      approvedAt !== reviewApprovedAt ||
      publishedAt < approvedAt ||
      publishedAt > Date.now()
    ) {
      return null;
    }

    const validation =
      validateAnnualAwardEvidence({
        season: record.season,
        seasonComplete: true,
        historicalCoverageVerified: true,
        publicationAuthorized: true,
        awards: review.awards,
      });

    if (!validation.publicationReady) {
      return null;
    }

    return record;
  } catch {
    return null;
  }
}
