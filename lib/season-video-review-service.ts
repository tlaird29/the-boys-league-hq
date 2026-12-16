import "server-only";

import { createHash } from "node:crypto";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
} from "./season-video-final-review";

import {
  prepareDocumentaryFinalReview,
  type DocumentaryTechnicalInspection,
} from "./documentary-render-review";

import {
  validateDocumentaryStorageRecord,
  type DocumentaryStorageRecord,
} from "./documentary-storage";

export const SEASON_VIDEO_SERVICE_POLICY =
  Object.freeze({
    atomicReviewRegistrationImplemented: true,
    revisionSpecificApprovalImplemented: true,
    commissionerQueueIntegrationImplemented: true,

    verifiedRendererIntegration: false,
    verifiedCommissionerIntegration: false,
    verifiedPrivateStorage: false,

    registrationEnabled: false,
    approvalEnabled: false,
    publicationEnabled: false,

    automaticSpendingEnabled: false,
    automaticApprovalEnabled: false,
  });

function authorizationReference() {
  return (
    process.env
      .HISTORICAL_FINALE_AUTHORIZATION_REFERENCE
      ?.trim() ?? ""
  );
}

function configuredCommissionerId() {
  return (
    process.env.HISTORICAL_COMMISSIONER_ID
      ?.trim() ?? ""
  );
}

export function getSeasonVideoApprovalRevision(
  identity: SeasonVideoIdentity
): string {
  if (!validSeasonVideoIdentity(identity)) {
    throw new Error(
      "Invalid season video identity."
    );
  }

  return createHash("sha256")
    .update(
      JSON.stringify([
        identity.season,
        identity.revision,
        identity.sourceFingerprint,
        identity.videoFingerprint,
      ])
    )
    .digest("hex");
}

export function getSeasonVideoServiceReadiness() {
  const access =
    getHistoricalAccessPolicy();

  const blockers: string[] = [];

  if (
    !access.historicalRecordStorageAllowed
  ) {
    blockers.push(
      "Historical storage authorization required."
    );
  }

  if (
    !access.documentaryProductionAllowed
  ) {
    blockers.push(
      "Documentary production authorization required."
    );
  }

  if (
    !access.documentaryPublicationAllowed
  ) {
    blockers.push(
      "Documentary publication authorization required."
    );
  }

  if (
    !authorizationReference() ||
    authorizationReference().length > 500
  ) {
    blockers.push(
      "Documentary authorization reference required."
    );
  }

  if (
    !configuredCommissionerId() ||
    !process.env.COMMISSIONER_EMAIL?.trim()
  ) {
    blockers.push(
      "Verified commissioner identity configuration required."
    );
  }

  if (
    !SEASON_VIDEO_SERVICE_POLICY
      .verifiedRendererIntegration
  ) {
    blockers.push(
      "Production rendering integration requires verification."
    );
  }

  if (
    !SEASON_VIDEO_SERVICE_POLICY
      .verifiedCommissionerIntegration
  ) {
    blockers.push(
      "Authenticated commissioner integration required."
    );
  }

  if (
    !SEASON_VIDEO_SERVICE_POLICY
      .verifiedPrivateStorage
  ) {
    blockers.push(
      "Private video storage requires verification."
    );
  }

  const ready =
    blockers.length === 0;

  return {
    ready,
    blockers,

    policy: SEASON_VIDEO_SERVICE_POLICY,

    registrationEnabled:
      ready &&
      SEASON_VIDEO_SERVICE_POLICY
        .registrationEnabled &&
      process.env.SEASON_VIDEO_REGISTRATION ===
        "enabled",

    approvalEnabled:
      ready &&
      SEASON_VIDEO_SERVICE_POLICY
        .approvalEnabled &&
      process.env.SEASON_VIDEO_APPROVAL ===
        "enabled",

    publicationEnabled:
      ready &&
      SEASON_VIDEO_SERVICE_POLICY
        .publicationEnabled &&
      process.env.SEASON_VIDEO_PUBLICATION ===
        "enabled",

    commissionerApprovalRequired: true,

    separateScriptApprovalRequired: false,

    automaticSpendingEnabled: false,

    automaticApprovalEnabled: false,
  };
}

export type VerifiedSeasonVideoRegistration = {
  technical:
    DocumentaryTechnicalInspection;

  storage:
    DocumentaryStorageRecord;

  independentFactualReviewPassed:
    boolean;

  independentTechnicalReviewPassed:
    boolean;

  privateStorageVerified:
    boolean;

  storedVideoFingerprint:
    string | null;
};

export async function registerVerifiedSeasonVideo(
  client: SupabaseClient,
  input: VerifiedSeasonVideoRegistration
) {
  const result = (
    status: string,
    registered = false,
    databaseWrites = 0,
    approvalRevision: string | null = null
  ) => ({
    status,
    registered,
    databaseWrites,
    approvalRevision,
    commissionerApprovalRequired: true,
    automaticApprovalPerformed: false,
    emailsSent: 0,
    published: false,
  });

  const readiness =
    getSeasonVideoServiceReadiness();

  if (!readiness.registrationEnabled) {
    return result("blocked");
  }

  const access =
    getHistoricalAccessPolicy();

  const technical =
    input.technical;

  const storage =
    input.storage;

  const identity: SeasonVideoIdentity = {
    season: technical.season,
    revision: technical.revision,

    sourceFingerprint:
      technical.sourceFingerprint,

    videoFingerprint:
      technical.videoFingerprint,
  };

  if (
    !validSeasonVideoIdentity(identity)
  ) {
    return result("invalid");
  }

  const storageIssues =
    validateDocumentaryStorageRecord(
      storage
    );

  if (
    storageIssues.length > 0 ||
    storage.status !== "verified" ||
    storage.mediaVerified !== true ||
    storage.season !== identity.season ||
    storage.revision !== identity.revision ||
    storage.sourceFingerprint !==
      identity.sourceFingerprint ||
    storage.videoFingerprint !==
      identity.videoFingerprint ||
    input.privateStorageVerified !== true ||
    input.storedVideoFingerprint !==
      identity.videoFingerprint ||
    storage.finalApprovalFingerprint !== null ||
    storage.publishedAt !== null
  ) {
    return result("invalid-storage");
  }

  const review =
    prepareDocumentaryFinalReview({
      technical,

      independentFactualReviewPassed:
        input.independentFactualReviewPassed,

      independentTechnicalReviewPassed:
        input.independentTechnicalReviewPassed,

      privateStorageVerified:
        input.privateStorageVerified,

      storedVideoFingerprint:
        input.storedVideoFingerprint,

      approval: null,

      authenticatedCommissionerId: null,

      publicationAuthorized:
        access.documentaryPublicationAllowed,
    });

  if (
    review.reviewReady !== true ||
    review.publicationReady !== false
  ) {
    return result(
      "verification-required"
    );
  }

  const approvalRevision =
    getSeasonVideoApprovalRevision(
      identity
    );

  try {
    const { data, error } =
      await client.rpc(
        "register_verified_season_video",
        {
          p_season:
            identity.season,

          p_revision:
            identity.revision,

          p_source_fingerprint:
            identity.sourceFingerprint,

          p_video_fingerprint:
            identity.videoFingerprint,

          p_storage_path:
            storage.objectPath,

          p_duration_seconds:
            technical.durationSeconds,

          p_inspected_at:
            technical.inspectedAt,

          p_authorization_reference:
            authorizationReference(),
        }
      );

    if (error) {
      return result(
        "reconciliation-required"
      );
    }

    if (data === "registered") {
      return result(
        "registered",
        true,
        2,
        approvalRevision
      );
    }

    if (
      data === "already-registered"
    ) {
      return result(
        "already-registered",
        true,
        0,
        approvalRevision
      );
    }

    if (
      data === "invalid" ||
      data === "conflict" ||
      data === "stale"
    ) {
      return result(data);
    }

    return result(
      "reconciliation-required"
    );

  } catch {
    return result(
      "reconciliation-required"
    );
  }
}

export async function approveSeasonVideo(
  client: SupabaseClient,
  request: {
    identity: SeasonVideoIdentity;

    commissionerId: string;

    commissionerAuthenticated: boolean;
  }
) {
  const result = (
    status: string,
    databaseWrites = 0
  ) => ({
    status,
    databaseWrites,
    published: false,
    automaticApprovalPerformed: false,
  });

  const readiness =
    getSeasonVideoServiceReadiness();

  if (!readiness.approvalEnabled) {
    return result("blocked");
  }

  if (
    request.commissionerAuthenticated !== true ||
    !request.commissionerId?.trim() ||
    request.commissionerId !==
      configuredCommissionerId() ||
    !validSeasonVideoIdentity(
      request.identity
    )
  ) {
    return result("invalid");
  }

  try {
    const identity =
      request.identity;

    const { data, error } =
      await client.rpc(
        "approve_registered_season_video",
        {
          p_season:
            identity.season,

          p_revision:
            identity.revision,

          p_source_fingerprint:
            identity.sourceFingerprint,

          p_video_fingerprint:
            identity.videoFingerprint,

          p_commissioner_id:
            request.commissionerId,

          p_authorization_reference:
            authorizationReference(),
        }
      );

    if (error) {
      return result(
        "reconciliation-required"
      );
    }

    if (data === "approved") {
      return result(
        "approved",
        2
      );
    }

    if (data === "already-approved") {
      return result(
        "already-approved"
      );
    }

    if (
      data === "stale" ||
      data === "invalid" ||
      data === "missing" ||
      data === "conflict"
    ) {
      return result(data);
    }

    return result(
      "reconciliation-required"
    );

  } catch {
    return result(
      "reconciliation-required"
    );
  }
}