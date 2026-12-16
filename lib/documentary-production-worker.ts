import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  claimHistoricalFinaleExecution,
  finishHistoricalFinaleExecution,
  getHistoricalExecutionAccess,
  type HistoricalFinaleExecutionClaim,
} from "./historical-finale-execution-store";

import {
  prepareDocumentaryRenderPackage,
  type DocumentaryRenderPackage,
} from "./documentary-render-package";

import {
  DOCUMENTARY_WORKER_POLICY,
  runDocumentaryRenderWorker,
} from "./documentary-render-worker";

import {
  inspectDocumentaryOutput,
} from "./documentary-output-inspection";

import {
  getDocumentaryPrivateStorageReadiness,
  uploadVerifiedDocumentaryPrivately,
} from "./documentary-private-storage-service";

import {
  prepareDocumentaryFinalReview,
} from "./documentary-render-review";

import {
  getSeasonVideoApprovalRevision,
  getSeasonVideoServiceReadiness,
} from "./season-video-review-service";

import type {
  SeasonVideoIdentity,
} from "./season-video-final-review";

export const DOCUMENTARY_PRODUCTION_WORKER_POLICY =
  Object.freeze({
    rendererConnected: true,
    independentInspectionConnected: true,
    privateStorageConnected: true,
    atomicApprovalRegistrationConnected: true,

    productionExecutionVerified: false,

    automaticExecutionEnabled: false,
    automaticPublicationEnabled: false,
    automaticApprovalEnabled: false,

    maximumAutomaticSpendingCents: 0,

    commissionerFinalApprovalRequired: true,

    separateCommissionerScriptApprovalRequired: false,

    historicalNewsletterBackfillEnabled: false,
  });

export type DocumentaryFactualReview = {
  passed: boolean;

  sourceFingerprint: string;

  videoFingerprint: string;

  packageFingerprint: string;

  reviewedAt: string;
};

export type DocumentaryProductionWorkerInput = {
  package: DocumentaryRenderPackage;

  manifestPath: string;

  outputPath: string;

  // Must be supplied by a trusted internal
  // factual-review adapter, never an HTTP client.

  verifyRenderedFacts: (
    input: {
      identity: SeasonVideoIdentity;
      packageFingerprint: string;
      outputPath: string;
    }
  ) => Promise<DocumentaryFactualReview>;
};

export function getDocumentaryProductionWorkerReadiness() {
  const historical =
    getHistoricalAccessPolicy();

  const execution =
    getHistoricalExecutionAccess();

  const storage =
    getDocumentaryPrivateStorageReadiness();

  const review =
    getSeasonVideoServiceReadiness();

  const blockers: string[] = [];

  if (
    !historical.historicalRecordStorageAllowed ||
    !historical.documentaryProductionAllowed ||
    !historical.documentaryPublicationAllowed
  ) {
    blockers.push(
      "Documentary authorization is unavailable."
    );
  }

  if (!execution.executionAllowed) {
    blockers.push(
      "Distributed execution is not authorized."
    );
  }

  if (
    !DOCUMENTARY_WORKER_POLICY
      .productionEnabled
  ) {
    blockers.push(
      "Production rendering is disabled."
    );
  }

  if (!storage.ready) {
    blockers.push(
      ...storage.blockers
    );
  }

  if (!review.registrationEnabled) {
    blockers.push(
      "Verified final-review registration is disabled."
    );
  }

  if (
    !DOCUMENTARY_PRODUCTION_WORKER_POLICY
      .productionExecutionVerified
  ) {
    blockers.push(
      "End-to-end documentary execution requires verification."
    );
  }

  if (
    !DOCUMENTARY_PRODUCTION_WORKER_POLICY
      .automaticExecutionEnabled ||
    process.env.DOCUMENTARY_PRODUCTION_EXECUTION !==
      "enabled"
  ) {
    blockers.push(
      "Automatic documentary production is disabled."
    );
  }

  return {
    ready: blockers.length === 0,

    blockers,

    policy:
      DOCUMENTARY_PRODUCTION_WORKER_POLICY,

    commissionerApprovalRequired: true,

    automaticPublicationEnabled: false,
  };
}

async function currentClaim(
  client: SupabaseClient,
  claim: HistoricalFinaleExecutionClaim
): Promise<boolean> {

  const { data, error } =
    await client
      .from(
        "historical_finale_executions"
      )
      .select(
        "status,owner_token,lease_expires_at,season,action,input_revision"
      )
      .eq(
        "execution_key",
        claim.executionKey
      )
      .maybeSingle();

  return (
    !error &&
    !!data &&
    data.status === "running" &&
    data.owner_token ===
      claim.ownerToken &&
    data.season ===
      claim.identity.season &&
    data.action ===
      claim.identity.action &&
    data.input_revision ===
      claim.identity.inputRevision &&
    Number.isFinite(
      Date.parse(data.lease_expires_at ?? "")
    ) &&
    Date.parse(
      data.lease_expires_at ?? ""
    ) > Date.now()
  );
}

export async function runDocumentaryProductionWorker(
  client: SupabaseClient,
  input: DocumentaryProductionWorkerInput
) {
  const readiness =
    getDocumentaryProductionWorkerReadiness();

  let renderingPerformed = false;
  let uploadAttempts = 0;

  let claim:
    HistoricalFinaleExecutionClaim | null = null;

  const result = (
    status: string,
    reason: string,
    approvalRevision: string | null = null
  ) => ({
    status,
    reason,
    approvalRevision,

    renderingPerformed,

    uploadAttempts,

    executionKey:
      claim?.executionKey ?? null,

    commissionerApprovalRequired: true,

    automaticApprovalPerformed: false,

    historicalNewsletterJobs: 0,

    emailsSent: 0,

    amountSpentCents: 0,

    published: false,
  });

  if (!readiness.ready) {
    return result(
      "blocked",
      readiness.blockers.join("; ")
    );
  }

  const prepared =
    prepareDocumentaryRenderPackage(
      input.package
    );

  if (
    !prepared.readyForRendering ||
    !prepared.packageFingerprint ||
    !prepared.executionKey ||
    typeof input.verifyRenderedFacts !==
      "function"
  ) {
    return result(
      "blocked",
      "Verified documentary production package and factual-review adapter required."
    );
  }

  const authorizationReference =
    process.env
      .HISTORICAL_FINALE_AUTHORIZATION_REFERENCE
      ?.trim();

  if (
    !authorizationReference ||
    authorizationReference.length > 500 ||
    !getHistoricalExecutionAccess(
      input.package.identity
    ).executionAllowed
  ) {
    return result(
      "blocked",
      "Documentary execution authorization is unavailable."
    );
  }

  async function stop(
    reason: string,
    uncertain: boolean
  ) {
    if (!claim) {
      return result(
        uncertain
          ? "reconciliation-required"
          : "blocked",
        reason
      );
    }

    const completion =
      await finishHistoricalFinaleExecution(
        client,
        {
          claim,

          status:
            uncertain
              ? "uncertain"
              : "failed",

          failureReason:
            reason,
        }
      );

    return result(
      uncertain ||
      !completion.recorded
        ? "reconciliation-required"
        : "failed",

      reason
    );
  }

  try {
    const claimed =
      await claimHistoricalFinaleExecution(
        client,
        input.package.identity
      );

    if (!claimed.claim) {
      return result(
        claimed.status,
        "Execution lease is unavailable."
      );
    }

    claim =
      claimed.claim;

    if (
      claim.executionKey !==
        prepared.executionKey ||
      !await currentClaim(client, claim)
    ) {
      return stop(
        "Execution identity could not be verified.",
        true
      );
    }

    const rendered =
      await runDocumentaryRenderWorker({
        package: input.package,
        claim,
        manifestPath: input.manifestPath,
        outputPath: input.outputPath,
      });

    renderingPerformed =
      rendered.renderingPerformed;

    if (
      rendered.status !== "rendered" ||
      !rendered.result ||
      typeof rendered.result.videoFingerprint !==
        "string"
    ) {
      return stop(
        "Documentary rendering could not be confirmed.",

        rendered.status === "uncertain" ||
        renderingPerformed
      );
    }

    const identity: SeasonVideoIdentity = {
      season:
        input.package.manifest.season,

      revision:
        input.package.manifest.revision,

      sourceFingerprint:
        input.package.manifest.sourceFingerprint,

      videoFingerprint:
        rendered.result.videoFingerprint,
    };

    const inspection =
      await inspectDocumentaryOutput({
        path: input.outputPath,
        identity,
      });

    if (!inspection.verified) {
      return stop(
        inspection.issues.join("; "),
        true
      );
    }

    const factual =
      await input.verifyRenderedFacts({
        identity,

        packageFingerprint:
          prepared.packageFingerprint,

        outputPath:
          input.outputPath,
      });

    const reviewedAt =
      Date.parse(
        factual.reviewedAt
      );

    if (
      factual.passed !== true ||
      factual.sourceFingerprint !==
        identity.sourceFingerprint ||
      factual.videoFingerprint !==
        identity.videoFingerprint ||
      factual.packageFingerprint !==
        prepared.packageFingerprint ||
      !Number.isFinite(reviewedAt) ||
      reviewedAt <
        Date.parse(
          inspection.technical.inspectedAt
        ) ||
      reviewedAt > Date.now()
    ) {
      return stop(
        "Independent factual review is incomplete or does not match the rendered revision.",
        true
      );
    }

    if (
      !await currentClaim(client, claim) ||
      !getHistoricalExecutionAccess(
        claim.identity
      ).executionAllowed
    ) {
      return stop(
        "Execution lease expired before private storage.",
        true
      );
    }

    const stored =
      await uploadVerifiedDocumentaryPrivately(
        client,
        {
          identity,

          bytes:
            inspection.bytes,

          independentTechnicalReviewPassed:
            true,

          independentFactualReviewPassed:
            true,
        }
      );

    uploadAttempts =
      stored.uploadAttempts;

    if (
      stored.status !== "verified" ||
      !stored.record ||
      stored.privateStorageVerified !== true ||
      stored.storedVideoFingerprint !==
        identity.videoFingerprint
    ) {
      return stop(
        "Private storage could not be verified.",
        true
      );
    }

    const review =
      prepareDocumentaryFinalReview({
        technical:
          inspection.technical,

        independentFactualReviewPassed:
          true,

        independentTechnicalReviewPassed:
          true,

        privateStorageVerified:
          stored.privateStorageVerified,

        storedVideoFingerprint:
          stored.storedVideoFingerprint,

        approval:
          null,

        authenticatedCommissionerId:
          null,

        publicationAuthorized:
          getHistoricalAccessPolicy()
            .documentaryPublicationAllowed,
      });

    if (
      review.reviewReady !== true ||
      review.publicationReady !== false ||
      !getSeasonVideoServiceReadiness()
        .registrationEnabled
    ) {
      return stop(
        "Final documentary review is not ready.",
        true
      );
    }

    const { data, error } =
      await client.rpc(
        "register_documentary_private_review",
        {
          p_execution_key:
            claim.executionKey,

          p_owner_token:
            claim.ownerToken,

          p_input_revision:
            claim.identity.inputRevision,

          p_season:
            identity.season,

          p_revision:
            identity.revision,

          p_source_fingerprint:
            identity.sourceFingerprint,

          p_video_fingerprint:
            identity.videoFingerprint,

          p_storage_path:
            stored.record.objectPath,

          p_byte_length:
            stored.record.byteLength,

          p_duration_seconds:
            inspection.technical.durationSeconds,

          p_inspected_at:
            inspection.technical.inspectedAt,

          p_authorization_reference:
            authorizationReference,
        }
      );

    if (
      error ||
      (
        data !== "registered" &&
        data !== "already-completed"
      )
    ) {
      return stop(
        "Private video registration requires reconciliation.",
        true
      );
    }

    // Storage registration, approval registration,
    // and execution completion are committed together.

    return result(
      "awaiting-commissioner-approval",

      "The verified private documentary is ready for final commissioner review.",

      getSeasonVideoApprovalRevision(
        identity
      )
    );

  } catch {
    return stop(
      "Documentary production could not be confirmed.",
      true
    );
  }
}