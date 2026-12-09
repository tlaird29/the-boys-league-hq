
export const SEASON_VIDEO_REVIEW_POLICY = {
  version: "1.0.0",
  targetDurationSeconds: 120,
  minimumDurationSeconds: 115,
  maximumDurationSeconds: 125,
  minimumWidth: 1280,
  minimumHeight: 720,
  minimumFps: 24,
  commissionerApprovalRequired: true,
  separateScriptApprovalRequired: false,
  automaticPublicationEnabled: false,
} as const;

export type SeasonVideoIdentity = {
  season: number;
  revision: number;
  sourceFingerprint: string;
  videoFingerprint: string;
};

export type SeasonVideoInspection = {
  identity: SeasonVideoIdentity;
  durationSeconds: number;
  width: number;
  height: number;
  fps: number;
  audioPresent: boolean;
  videoPresent: boolean;
  factualReviewPassed: boolean;
  inspectionPassed: boolean;
  inspectedAt: string;
};

export type SeasonVideoApproval = {
  identity: SeasonVideoIdentity;
  commissionerId: string;
  approvedAt: string;
};

export function validSeasonVideoIdentity(
  identity: SeasonVideoIdentity
): boolean {
  return (
    !!identity &&
    Number.isInteger(identity.season) &&
    identity.season >= 2020 &&
    identity.season <= 2100 &&
    Number.isInteger(identity.revision) &&
    identity.revision >= 1 &&
    /^[a-f0-9]{64}$/.test(
      identity.sourceFingerprint
    ) &&
    /^[a-f0-9]{64}$/.test(
      identity.videoFingerprint
    )
  );
}

export function sameSeasonVideoIdentity(
  a: SeasonVideoIdentity,
  b: SeasonVideoIdentity
): boolean {
  return (
    validSeasonVideoIdentity(a) &&
    validSeasonVideoIdentity(b) &&
    a.season === b.season &&
    a.revision === b.revision &&
    a.sourceFingerprint ===
      b.sourceFingerprint &&
    a.videoFingerprint ===
      b.videoFingerprint
  );
}

export function evaluateSeasonVideoReview(
  input: {
    identity: SeasonVideoIdentity;
    inspection: SeasonVideoInspection | null;
    approval: SeasonVideoApproval | null;
    authenticatedCommissionerId: string | null;
    publicationAuthorized: boolean;
    privateStorageVerified: boolean;
    now?: number;
  }
) {
  const policy = SEASON_VIDEO_REVIEW_POLICY;
  const now = input.now ?? Date.now();
  const inspection = input.inspection;
  const approval = input.approval;

  const inspectedAt = Date.parse(
    inspection?.inspectedAt ?? ""
  );

  const approvedAt = Date.parse(
    approval?.approvedAt ?? ""
  );

  const inspectionValid =
    validSeasonVideoIdentity(input.identity) &&
    inspection !== null &&
    sameSeasonVideoIdentity(
      input.identity,
      inspection.identity
    ) &&
    Number.isFinite(
      inspection.durationSeconds
    ) &&
    inspection.durationSeconds >=
      policy.minimumDurationSeconds &&
    inspection.durationSeconds <=
      policy.maximumDurationSeconds &&
    Number.isInteger(inspection.width) &&
    inspection.width >= policy.minimumWidth &&
    Number.isInteger(inspection.height) &&
    inspection.height >= policy.minimumHeight &&
    Number.isFinite(inspection.fps) &&
    inspection.fps >= policy.minimumFps &&
    inspection.audioPresent === true &&
    inspection.videoPresent === true &&
    inspection.factualReviewPassed === true &&
    inspection.inspectionPassed === true &&
    Number.isFinite(inspectedAt) &&
    inspectedAt <= now;

  const approvalValid =
    inspectionValid &&
    approval !== null &&
    sameSeasonVideoIdentity(
      input.identity,
      approval.identity
    ) &&
    !!input.authenticatedCommissionerId?.trim() &&
    approval.commissionerId ===
      input.authenticatedCommissionerId &&
    Number.isFinite(approvedAt) &&
    approvedAt >= inspectedAt &&
    approvedAt <= now;

  const reviewReady =
    inspectionValid &&
    input.privateStorageVerified === true;

  const publicationReady =
    reviewReady &&
    approvalValid &&
    input.publicationAuthorized === true;

  return {
    reviewReady,
    approvalValid,
    publicationReady,
    requiresNewApproval: !approvalValid,
    preservePreviousPublishedVideo: true,
    automaticPublicationEnabled: false,
  };
}
