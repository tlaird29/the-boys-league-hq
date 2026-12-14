
import {
  evaluateSeasonVideoReview,
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
  type SeasonVideoInspection,
  type SeasonVideoApproval,
} from "./season-video-final-review";

export type DocumentaryTechnicalInspection = {
  season: number;
  revision: number;
  sourceFingerprint: string;
  videoFingerprint: string;
  durationSeconds: number;
  width: number;
  height: number;
  fps: number;
  audioPresent: boolean;
  videoPresent: boolean;
  inspectedAt: string;
};

export function prepareDocumentaryFinalReview(
  input: {
    technical:
      DocumentaryTechnicalInspection;
    independentFactualReviewPassed: boolean;
    independentTechnicalReviewPassed: boolean;
    privateStorageVerified: boolean;
    storedVideoFingerprint: string | null;
    approval: SeasonVideoApproval | null;
    authenticatedCommissionerId: string | null;
    publicationAuthorized: boolean;
    now?: number;
  }
) {
  const technical = input.technical;

  const identity: SeasonVideoIdentity = {
    season: technical.season,
    revision: technical.revision,
    sourceFingerprint:
      technical.sourceFingerprint,
    videoFingerprint:
      technical.videoFingerprint,
  };

  if (!validSeasonVideoIdentity(identity)) {
    return {
      status: "blocked" as const,
      identity: null,
      reviewReady: false,
      publicationReady: false,
      commissionerApprovalRequired: true,
      separateScriptApprovalRequired: false,
      automaticPublicationEnabled: false,
    };
  }

  const inspection: SeasonVideoInspection = {
    identity,
    durationSeconds:
      technical.durationSeconds,
    width: technical.width,
    height: technical.height,
    fps: technical.fps,
    audioPresent:
      technical.audioPresent,
    videoPresent:
      technical.videoPresent,
    factualReviewPassed:
      input.independentFactualReviewPassed,
    inspectionPassed:
      input.independentTechnicalReviewPassed,
    inspectedAt:
      technical.inspectedAt,
  };

  const storageVerified =
    input.privateStorageVerified === true &&
    input.storedVideoFingerprint ===
      identity.videoFingerprint;

  const review = evaluateSeasonVideoReview({
    identity,
    inspection,
    approval: input.approval,
    authenticatedCommissionerId:
      input.authenticatedCommissionerId,
    publicationAuthorized:
      input.publicationAuthorized,
    privateStorageVerified:
      storageVerified,
    now: input.now,
  });

  return {
    status:
      review.publicationReady
        ? "approved" as const
        : review.reviewReady
          ? "awaiting-approval" as const
          : "awaiting-verification" as const,

    identity,
    inspection,

    ...review,

    commissionerApprovalRequired: true,
    separateScriptApprovalRequired: false,
    automaticPublicationEnabled: false,
    published: false,
  };
}
