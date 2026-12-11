import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  prepareAnnualAwardReview,
  type AnnualAwardReview,
} from "./annual-award-review";

import {
  prepareAnnualDocumentary,
  type AnnualDocumentaryDraft,
} from "./annual-season-documentary";

import type {
  SeasonAwardsInput,
} from "./season-awards";

import type {
  AnnualDocumentaryAsset,
} from "./annual-season-publication";

import {
  prepareAuthorizedAnnualPublication,
} from "./annual-season-publication-service";

export const ANNUAL_FINALE_POLICY =
  Object.freeze({
    targetDurationSeconds: 120,
    minimumDurationSeconds: 100,
    maximumDurationSeconds: 140,

    requireCommissionerAwardApproval: true,
    requireCommissionerDocumentaryApproval: true,

    automaticRenderingEnabled: false,
    automaticEmailEnabled: false,
    automaticPublicationEnabled: false,

    maximumAutomaticSpendingCents: 0,
  });

export type AnnualFinaleInput = {
  season: number;

  seasonComplete: boolean;

  historicalCoverageVerified: boolean;

  awardInput: SeasonAwardsInput | null;

  existingAwardReview:
    AnnualAwardReview | null;

  existingDocumentary:
    AnnualDocumentaryDraft | null;

  documentaryAsset:
    AnnualDocumentaryAsset | null;
};

export function coordinateAnnualSeasonFinale(
  input: AnnualFinaleInput
) {
  const access =
    getHistoricalAccessPolicy();

  const restrictions = {
    automaticRenderingEnabled: false,
    automaticEmailEnabled: false,
    automaticPublicationEnabled: false,
    yahooRequests: 0,
    aiRequests: 0,
    renderingRequests: 0,
    databaseWrites: 0,
    emailsSent: 0,
    amountSpentCents: 0,
  } as const;

  function result(
    stage: string,
    nextAction: string,
    review: AnnualAwardReview | null = null,
    documentary: AnnualDocumentaryDraft | null = null
  ) {
    return {
      season: input.season,
      stage,
      nextAction,
      review,
      documentary,
      ...restrictions,
    };
  }

  if (
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100
  ) {
    return result(
      "blocked",
      "Invalid season."
    );
  }

  if (
    !access.historicalRecordStorageAllowed ||
    !access.historicalRecordPublicationAllowed
  ) {
    return result(
      "authorization-required",
      "Verified historical storage and publication authorization is required."
    );
  }

  if (
    !input.seasonComplete ||
    !input.historicalCoverageVerified
  ) {
    return result(
      "awaiting-season-completion",
      "Wait for verified final season results."
    );
  }

  let review =
    input.existingAwardReview;

  if (
    review &&
    review.season !== input.season
  ) {
    return result(
      "blocked",
      "Annual award review season mismatch."
    );
  }

  if (!review) {
    if (
      !input.awardInput ||
      input.awardInput.season !== input.season
    ) {
      return result(
        "awaiting-award-evidence",
        "Verified annual award input is unavailable."
      );
    }

    review =
      prepareAnnualAwardReview(
        input.awardInput
      );
  }

  if (review.status === "blocked") {
    return result(
      "award-evidence-review",
      "Resolve incomplete annual award evidence.",
      review
    );
  }

  if (review.status !== "approved") {
    return result(
      "awaiting-award-approval",
      "Obtain commissioner approval of the annual award edition.",
      review
    );
  }

  const awardPublication =
    prepareAuthorizedAnnualPublication({
      season: input.season,
      seasonComplete: input.seasonComplete,
      historicalCoverageVerified:
        input.historicalCoverageVerified,
      review,
      documentary: null,
      asset: null,
    });

  if (!awardPublication.awardsReady) {
    return result(
      "award-evidence-review",
      "Approved award evidence failed publication validation.",
      review
    );
  }

  if (!access.documentaryProductionAllowed) {
    return result(
      "documentary-authorization-required",
      "Awards are ready independently. Documentary production requires separate authorization.",
      review
    );
  }

  let documentary =
    input.existingDocumentary;

  if (
    documentary &&
    (
      documentary.season !== input.season ||
      documentary.awardRevision !==
        review.revision
    )
  ) {
    return result(
      "documentary-revision-required",
      "Prepare a new documentary revision using the current approved awards.",
      review
    );
  }

  if (!documentary) {
    documentary =
      prepareAnnualDocumentary(
        review,
        {
          historicalCoverageVerified:
            input.historicalCoverageVerified,

          publicationAuthorized:
            access.historicalRecordPublicationAllowed,
        }
      );
  }

  if (documentary.status === "blocked") {
    return result(
      "documentary-evidence-review",
      "Resolve documentary evidence issues.",
      review,
      documentary
    );
  }

  if (documentary.status !== "approved") {
    return result(
      "awaiting-documentary-approval",
      "Obtain commissioner approval of the documentary script.",
      review,
      documentary
    );
  }

  if (!input.documentaryAsset) {
    return result(
      "awaiting-rendering",
      "An approved script is ready for an authorized renderer.",
      review,
      documentary
    );
  }

  const publication =
    prepareAuthorizedAnnualPublication({
      season: input.season,
      seasonComplete: input.seasonComplete,
      historicalCoverageVerified:
        input.historicalCoverageVerified,
      review,
      documentary,
      asset: input.documentaryAsset,
    });

  if (!publication.documentaryReady) {
    return result(
      "awaiting-asset-verification",
      "Verify the current rendered documentary and its publication authorization.",
      review,
      documentary
    );
  }

  return {
    ...result(
      "awaiting-final-video-approval",
      "Obtain final commissioner approval of the rendered video before publication.",
      review,
      documentary
    ),

    publicationPackageReady: true,

    finalVideoApprovalRequired: true,

    readyForAutomaticPublication: false,
  };
}

export function getAnnualFinaleIntegrationStatus() {
  const access =
    getHistoricalAccessPolicy();

  return {
    policy: ANNUAL_FINALE_POLICY,

    historicalStorageAuthorized:
      access.historicalRecordStorageAllowed,

    awardPublicationAuthorized:
      access.historicalRecordPublicationAllowed,

    documentaryProductionAuthorized:
      access.documentaryProductionAllowed,

    documentaryPublicationAuthorized:
      access.documentaryPublicationAllowed,

    annualAwardCoordinatorImplemented: true,

    documentaryPreparationImplemented: true,

    documentaryDatabaseSchemaImplemented: true,

    documentaryRecordValidationImplemented: true,

    actualRendererConnected: false,

    finalVideoApprovalConnected: false,

    automaticEmailConnected: false,

    scheduledExecutionEnabled: false,

    automaticPublicationEnabled: false,

    maximumAutomaticSpendingCents: 0,
  };
}
