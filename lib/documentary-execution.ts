import { createHash } from "node:crypto";

import {
  createDocumentaryFingerprint,
  isDocumentaryFingerprint,
  planDocumentaryProduction,
  type DocumentaryApproval,
  type DocumentaryProductionInput,
} from "./documentary-production";

import {
  generateDocumentaryDraft,
  validateDocumentaryScript,
  type DocumentaryEditorialInput,
  type DocumentaryEditorialBrief,
  type DocumentaryScript,
} from "./documentary-script";

import {
  buildDocumentaryComposition,
  type DocumentaryComposition,
} from "./documentary-composition";

import type {
  DocumentaryNarrationInput,
} from "./documentary-narration";

export const DOCUMENTARY_EXECUTION_POLICY = {
  version: "1.0.0",
  productionEnabled: false,
  narrationEnabled: false,
  renderingEnabled: false,
  storageEnabled: false,
  publicationEnabled: false,
  automaticSpendingEnabled: false,
  authorizedBudgetCents: 0,
  maximumVideoBytes: 250 * 1024 * 1024,
  maximumReviewNotesLength: 4000,
  requireCommissionerApproval: true,
  requireTechnicalVerification: true,
} as const;

export type DocumentaryReviewDecision =
  | "approve"
  | "request-revision";

export type DocumentaryReviewInput = {
  commissionerAuthenticated: boolean;
  commissionerAuthorized: boolean;
  reviewerId: string;
  decision: DocumentaryReviewDecision;
  artifactFingerprint: string;
  notes: string;
  reviewedAt: Date;
};

export type DocumentaryReviewRecord = {
  reviewerId: string;
  decision: DocumentaryReviewDecision;
  artifactFingerprint: string;
  notes: string;
  reviewedAt: string;
  fingerprint: string;
};

export function reviewDocumentaryArtifact(
  expectedFingerprint: string,
  input: DocumentaryReviewInput
) {
  const issues: string[] = [];

  if (
    input.commissionerAuthenticated !== true ||
    input.commissionerAuthorized !== true
  ) {
    issues.push(
      "Authenticated commissioner authorization is required."
    );
  }

  if (
    typeof input.reviewerId !== "string" ||
    input.reviewerId.trim().length === 0 ||
    input.reviewerId.length > 200
  ) {
    issues.push("Invalid commissioner identity.");
  }

  if (
    !isDocumentaryFingerprint(expectedFingerprint) ||
    input.artifactFingerprint !== expectedFingerprint
  ) {
    issues.push(
      "Review does not match the current artifact."
    );
  }

  if (
    input.decision !== "approve" &&
    input.decision !== "request-revision"
  ) {
    issues.push("Invalid review decision.");
  }

  if (
    typeof input.notes !== "string" ||
    input.notes.length >
      DOCUMENTARY_EXECUTION_POLICY.maximumReviewNotesLength
  ) {
    issues.push("Invalid commissioner notes.");
  }

  if (
    input.decision === "request-revision" &&
    typeof input.notes === "string" &&
    input.notes.trim().length < 10
  ) {
    issues.push(
      "Revision requests require meaningful instructions."
    );
  }

  if (
    !(input.reviewedAt instanceof Date) ||
    !Number.isFinite(input.reviewedAt.getTime())
  ) {
    issues.push("Invalid review date.");
  }

  if (issues.length > 0) {
    return {
      status: "blocked" as const,
      issues,
      record: null,
      approval: null,
      databaseWrites: 0,
      readyForPublication: false,
    };
  }

  const identity = {
    reviewerId: input.reviewerId.trim(),
    decision: input.decision,
    artifactFingerprint: expectedFingerprint,
    notes: input.notes.trim(),
    reviewedAt: input.reviewedAt.toISOString(),
  };

  const record: DocumentaryReviewRecord = {
    ...identity,

    fingerprint: createDocumentaryFingerprint([
      "documentary-review-v1",
      JSON.stringify(identity),
    ]),
  };

  const approval: DocumentaryApproval | null =
    input.decision === "approve"
      ? {
          commissionerApproved: true,
          artifactFingerprint: expectedFingerprint,
        }
      : null;

  return {
    status:
      input.decision === "approve"
        ? "approved" as const
        : "revision-requested" as const,

    issues: [],
    record,
    approval,
    databaseWrites: 0,
    readyForPublication: false,
  };
}

export function reviewDocumentaryScript(
  script: DocumentaryScript,
  brief: DocumentaryEditorialBrief,
  review: DocumentaryReviewInput
) {
  const issues =
    validateDocumentaryScript(script, brief);

  if (issues.length > 0) {
    return {
      status: "blocked" as const,
      issues,
      record: null,
      approval: null,
      databaseWrites: 0,
      readyForPublication: false,
    };
  }

  return reviewDocumentaryArtifact(
    script.fingerprint,
    review
  );
}

export function prepareDocumentaryRegeneration(
  input: DocumentaryEditorialInput,
  previousScript: DocumentaryScript,
  previousBrief: DocumentaryEditorialBrief,
  review: DocumentaryReviewInput
) {
  const decision = reviewDocumentaryScript(
    previousScript,
    previousBrief,
    review
  );

  if (
    decision.status !== "revision-requested" ||
    !decision.record
  ) {
    return {
      status: "blocked" as const,
      issues: [
        ...decision.issues,
        "An authorized revision request is required.",
      ],
      draft: null,
      previousApprovalRetained: false,
      readyForPublication: false,
      databaseWrites: 0,
      aiRequests: 0,
    };
  }

  const draft =
    generateDocumentaryDraft(input);

  if (!draft.script) {
    return {
      status: "blocked" as const,
      issues: draft.issues,
      draft: null,
      previousApprovalRetained: false,
      readyForPublication: false,
      databaseWrites: 0,
      aiRequests: 0,
    };
  }

  if (
    draft.script.season !== previousScript.season ||
    draft.script.revision !== previousScript.revision ||
    draft.script.sourceFingerprint !==
      previousScript.sourceFingerprint
  ) {
    return {
      status: "blocked" as const,
      issues: [
        "Regeneration must match the current documentary revision and historical source.",
      ],
      draft: null,
      previousApprovalRetained: false,
      readyForPublication: false,
      databaseWrites: 0,
      aiRequests: 0,
    };
  }

  if (
    draft.script.fingerprint ===
    previousScript.fingerprint
  ) {
    return {
      status: "unchanged" as const,
      issues: [
        "The supplied editorial input produced the same script.",
        "Change the editorial input before regenerating.",
      ],
      draft: null,
      previousApprovalRetained: false,
      readyForPublication: false,
      databaseWrites: 0,
      aiRequests: 0,
    };
  }

  return {
    status: "draft-regenerated" as const,
    issues: [],
    draft,
    revisionNotes: decision.record.notes,
    previousApprovalRetained: false,
    previousNarrationRetained: false,
    previousGraphicsRetained: false,
    previousVideoRetained: false,
    commissionerReviewRequired: true,
    readyForPublication: false,
    databaseWrites: 0,
    aiRequests: 0,
  };
}

export type DocumentaryExecutionAdapter = {
  providerId: string;

  generateNarration(
    composition: DocumentaryComposition
  ): Promise<Uint8Array>;

  renderVideo(
    composition: DocumentaryComposition,
    narration: Uint8Array
  ): Promise<Uint8Array>;
};

export async function executeDocumentaryMedia(
  input: DocumentaryNarrationInput,
  adapter?: DocumentaryExecutionAdapter
) {
  const planned =
    buildDocumentaryComposition(input);

  const blockers = [...planned.issues];

  if (!adapter) {
    blockers.push(
      "No documentary execution provider is configured."
    );
  }

  blockers.push(
    "Live documentary execution is disabled.",
    "Authorized production budget is zero.",
    "Provider and media verification must be completed before activation."
  );

  return {
    status: "blocked" as const,
    blockers,
    composition: planned.composition,
    providerConfigured: Boolean(adapter),
    narrationRequests: 0,
    renderingRequests: 0,
    storageWrites: 0,
    databaseWrites: 0,
    amountSpentCents: 0,
    readyForPublication: false,
  };
}

export function hashDocumentaryMedia(
  bytes: Uint8Array
): string {
  return createHash("sha256")
    .update(bytes)
    .digest("hex");
}

export type DocumentaryVideoInspection = {
  contentFingerprint: string;
  width: number;
  height: number;
  fps: number;
  frameCount: number;
  durationMs: number;
  videoCodec: string;
  audioCodec: string;
  audioPresent: boolean;
  container: string;
};

export function inspectDocumentaryVideo(
  bytes: Uint8Array,
  inspection: DocumentaryVideoInspection
) {
  const issues: string[] = [];

  if (
    bytes.byteLength < 12 ||
    bytes.byteLength >
      DOCUMENTARY_EXECUTION_POLICY.maximumVideoBytes
  ) {
    issues.push("Invalid documentary file size.");
  }

  const header = Buffer.from(
    bytes.subarray(0, 12)
  );

  if (
    header.length < 12 ||
    header.toString("ascii", 4, 8) !== "ftyp"
  ) {
    issues.push(
      "Documentary does not contain the expected MP4 header."
    );
  }

  const fingerprint =
    hashDocumentaryMedia(bytes);

  if (
    inspection.contentFingerprint !== fingerprint
  ) {
    issues.push(
      "Video content fingerprint does not match."
    );
  }

  if (
    inspection.width !== 1920 ||
    inspection.height !== 1080 ||
    inspection.fps !== 30 ||
    inspection.frameCount !== 3600 ||
    inspection.durationMs !== 120000 ||
    inspection.videoCodec !== "h264" ||
    inspection.audioCodec !== "aac" ||
    inspection.audioPresent !== true ||
    inspection.container !== "mp4"
  ) {
    issues.push(
      "Video does not match the documentary output specification."
    );
  }

  return {
    status:
      issues.length === 0
        ? "metadata-matched" as const
        : "blocked" as const,

    issues,
    fingerprint,
    byteLength: bytes.byteLength,
    actualMediaVerified: false,
    independentInspectionRequired: true,
    readyForPublication: false,
  };
}

export function getDocumentaryExecutionStatus(
  input: DocumentaryProductionInput
) {
  const production =
    planDocumentaryProduction(input);

  return {
    production,
    policy: DOCUMENTARY_EXECUTION_POLICY,
    providerConnected: false,
    actualNarrationVerified: false,
    actualGraphicsVerified: false,
    actualVideoVerified: false,
    readyForExecution: false,
    readyForPublication: false,
    amountSpentCents: 0,
  };
}