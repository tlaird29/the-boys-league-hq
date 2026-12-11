import type {
  AnnualAwardReview,
} from "./annual-award-review";

import type {
  AnnualDocumentaryDraft,
} from "./annual-season-documentary";

import {
  validateAnnualAwardEvidence,
} from "./annual-award-evidence-validation";

export function evaluateAnnualSeasonArchive(
  input: {
    season: number;
    seasonComplete: boolean;
    historicalCoverageVerified: boolean;
    publicationAuthorized: boolean;
    awards: AnnualAwardReview | null;
    documentary: AnnualDocumentaryDraft | null;
    documentaryAssetVerified: boolean;
  }
) {
  const issues: string[] = [];

  if (
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100
  ) {
    issues.push("Invalid season.");
  }

  if (!input.seasonComplete) {
    issues.push("Season is incomplete.");
  }

  if (!input.historicalCoverageVerified) {
    issues.push(
      "Historical coverage is unverified."
    );
  }

  if (!input.publicationAuthorized) {
    issues.push(
      "Publication is unauthorized."
    );
  }

  const awards = input.awards;

  const awardsReady =
    awards !== null &&
    awards.season === input.season &&
    awards.status === "approved" &&
    Boolean(awards.approvedAt) &&
    Boolean(awards.approvedBy) &&
    validateAnnualAwardEvidence({
      season: input.season,
      seasonComplete: input.seasonComplete,
      historicalCoverageVerified:
        input.historicalCoverageVerified,
      publicationAuthorized:
        input.publicationAuthorized,
      awards: awards.awards,
    }).publicationReady;

  if (!awardsReady) {
    issues.push(
      "Approved annual awards are required."
    );
  }

  const documentary = input.documentary;

  const documentaryReady =
    documentary !== null &&
    awards !== null &&
    awardsReady &&
    documentary.season === input.season &&
    documentary.awardRevision ===
      awards.revision &&
    documentary.status === "approved" &&
    Boolean(documentary.approvedAt) &&
    Boolean(documentary.approvedBy);

  if (!documentaryReady) {
    issues.push(
      "Current documentary approval is required."
    );
  }

  if (!input.documentaryAssetVerified) {
    issues.push(
      "Rendered documentary asset is unverified."
    );
  }

  const archiveReady =
    issues.length === 0;

  return {
    season: input.season,
    awardsReady,
    documentaryReady,

    documentaryAssetVerified:
      input.documentaryAssetVerified,

    archiveReady,

    status: archiveReady
      ? "ready-for-activation" as const
      : "awaiting-requirements" as const,

    issues: [...new Set(issues)],

    automaticPublicationEnabled: false,
    automaticRenderingEnabled: false,
    automaticEmailEnabled: false,
    databaseWrites: 0,
    paidRequests: 0,
  };
}
