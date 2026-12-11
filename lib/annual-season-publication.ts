import type {
  AnnualAwardReview,
} from "./annual-award-review";

import type {
  AnnualDocumentaryDraft,
} from "./annual-season-documentary";

import {
  validateAnnualAwardEvidence,
} from "./annual-award-evidence-validation";

import {
  evaluateAnnualSeasonArchive,
} from "./annual-season-archive-readiness";

export const ANNUAL_PUBLICATION_POLICY =
  Object.freeze({
    awardsIndependentOfDocumentary: true,
    commissionerApprovalRequired: true,
    historicalAuthorizationRequired: true,
    preserveHistoricalManagerIds: true,
    automaticPublicationEnabled: false,
    automaticDatabaseWritesEnabled: false,
  });

export type AnnualDocumentaryAsset = {
  season: number;
  awardRevision: number;
  documentaryRevision: number;
  videoUrl: string;
  downloadUrl: string | null;
  durationSeconds: number;
  verified: boolean;
};

export type AnnualPublicationInput = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  publicationAuthorized: boolean;
  documentaryPublicationAuthorized: boolean;
  review: AnnualAwardReview | null;
  documentary: AnnualDocumentaryDraft | null;
  asset: AnnualDocumentaryAsset | null;
};

function validHttpsUrl(
  value: string
) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname.length > 0 &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function prepareAnnualPublication(
  input: AnnualPublicationInput
) {
  const issues: string[] = [];

  const review = input.review;
  const documentary = input.documentary;
  const asset = input.asset;

  const awardsReady =
    review !== null &&
    review.season === input.season &&
    review.status === "approved" &&
    review.issues.length === 0 &&
    Boolean(review.approvedBy?.trim()) &&
    Number.isFinite(
      Date.parse(review.approvedAt ?? "")
    ) &&
    validateAnnualAwardEvidence({
      season: input.season,
      seasonComplete: input.seasonComplete,
      historicalCoverageVerified:
        input.historicalCoverageVerified,
      publicationAuthorized:
        input.publicationAuthorized,
      awards: review.awards,
    }).publicationReady;

  if (!awardsReady) {
    issues.push(
      "Annual award publication requirements are incomplete."
    );
  }

  const assetVerified =
    asset !== null &&
    review !== null &&
    documentary !== null &&
    asset.verified === true &&
    asset.season === input.season &&
    asset.awardRevision === review.revision &&
    asset.documentaryRevision ===
      documentary.revision &&
    Number.isFinite(asset.durationSeconds) &&
    asset.durationSeconds >= 100 &&
    asset.durationSeconds <= 140 &&
    validHttpsUrl(asset.videoUrl) &&
    (
      asset.downloadUrl === null ||
      validHttpsUrl(asset.downloadUrl)
    );

  const archive =
    evaluateAnnualSeasonArchive({
      season: input.season,
      seasonComplete: input.seasonComplete,
      historicalCoverageVerified:
        input.historicalCoverageVerified,
      publicationAuthorized:
        input.publicationAuthorized,
      awards: review,
      documentary,
      documentaryAssetVerified: assetVerified,
    });

  const documentaryReady =
    awardsReady &&
    archive.archiveReady &&
    documentary !== null &&
    documentary.issues.length === 0 &&
    input.documentaryPublicationAuthorized;

  if (!documentaryReady) {
    issues.push(
      ...archive.issues
    );

    if (
      !input.documentaryPublicationAuthorized
    ) {
      issues.push(
        "Documentary publication is unauthorized."
      );
    }
  }

  const awardEdition =
    awardsReady && review
      ? {
          season: input.season,
          seasonComplete: true,
          historicalCoverageVerified: true,
          publicationAuthorized: true,

          awards: review.awards.map(
            award => ({
              ...award,

              recipients:
                award.recipients.map(
                  recipient => ({
                    ...recipient,
                    evidence: "",
                  })
                ),

              explanation:
                award.method === "automatic"
                  ? "Calculated from verified season results."
                  : "Approved by the commissioner.",
            })
          ),
        }
      : null;

  const champion =
    awardEdition?.awards.find(
      award => award.id === "champion"
    )?.recipients[0] ?? null;

  const documentaryEdition =
    documentaryReady &&
    documentary &&
    asset
      ? {
          season: input.season,
          title: documentary.title,
          videoUrl: asset.videoUrl,
          downloadUrl: asset.downloadUrl,
          durationSeconds:
            asset.durationSeconds,
        }
      : null;

  return {
    season: input.season,

    status:
      awardsReady && documentaryReady
        ? "complete" as const
        : awardsReady
          ? "awards-ready" as const
          : "blocked" as const,

    awardsReady,
    documentaryReady,

    awardEdition,
    documentaryEdition,

    champion: champion
      ? {
          managerId: champion.managerId,
          managerName: champion.managerName,
          teamName: champion.teamName,
        }
      : null,

    issues: [...new Set(issues)],

    automaticPublicationEnabled: false,
    databaseWrites: 0,
    emailsSent: 0,
    paidRequests: 0,
  };
}
