import {
  isDocumentaryFingerprint,
  planDocumentaryProduction,
  type DocumentaryProductionInput,
} from "./documentary-production";

import {
  DOCUMENTARY_EXECUTION_POLICY,
} from "./documentary-execution";

import type {
  SeasonRecap,
} from "../app/season-recaps";

export const DOCUMENTARY_STORAGE_POLICY = {
  version: "1.0.0",
  bucket: "season-documentaries",
  contentType: "video/mp4",
  publicBucket: false,
  automaticUploadEnabled: false,
  automaticPublicationEnabled: false,
  playbackEnabled: false,
  downloadEnabled: false,
  preservePublishedRevisions: true,
  signedUrlLifetimeSeconds: 900,
  maximumFileBytes:
    DOCUMENTARY_EXECUTION_POLICY.maximumVideoBytes,
} as const;

export type DocumentaryStorageRecord = {
  season: number;
  revision: number;
  sourceFingerprint: string;
  videoFingerprint: string;
  objectPath: string;
  byteLength: number;
  contentType: "video/mp4";
  status:
    | "draft"
    | "verified"
    | "approved"
    | "published"
    | "superseded";
  mediaVerified: boolean;
  finalApprovalFingerprint: string | null;
  publicationAuthorized: boolean;
  publishedAt: string | null;
};

export function getDocumentaryObjectPath(
  season: number,
  revision: number,
  videoFingerprint: string
): string {
  if (
    !Number.isSafeInteger(season) ||
    season < 2020 ||
    season > 2100 ||
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    !isDocumentaryFingerprint(videoFingerprint)
  ) {
    throw new Error(
      "Invalid documentary storage identity."
    );
  }

  return (
    `${season}/revision-${revision}/` +
    `${videoFingerprint}.mp4`
  );
}

export function validateDocumentaryStorageRecord(
  record: DocumentaryStorageRecord
): string[] {
  const issues: string[] = [];

  let expectedPath: string | null = null;

  try {
    expectedPath = getDocumentaryObjectPath(
      record.season,
      record.revision,
      record.videoFingerprint
    );
  } catch {
    issues.push(
      "Invalid documentary storage identity."
    );
  }

  if (
    !isDocumentaryFingerprint(
      record.sourceFingerprint
    )
  ) {
    issues.push(
      "Invalid documentary source fingerprint."
    );
  }

  if (
    !expectedPath ||
    record.objectPath !== expectedPath
  ) {
    issues.push(
      "Storage path does not match documentary identity."
    );
  }

  if (
    !Number.isSafeInteger(record.byteLength) ||
    record.byteLength <= 0 ||
    record.byteLength >
      DOCUMENTARY_STORAGE_POLICY.maximumFileBytes
  ) {
    issues.push("Invalid documentary file size.");
  }

  if (record.contentType !== "video/mp4") {
    issues.push("Invalid documentary content type.");
  }

  if (
    ![
      "draft",
      "verified",
      "approved",
      "published",
      "superseded",
    ].includes(record.status)
  ) {
    issues.push("Invalid documentary storage status.");
  }

  if (
    record.finalApprovalFingerprint !== null &&
    record.finalApprovalFingerprint !==
      record.videoFingerprint
  ) {
    issues.push(
      "Final approval does not match the stored video."
    );
  }

  if (
    [
      "verified",
      "approved",
      "published",
    ].includes(record.status) &&
    record.mediaVerified !== true
  ) {
    issues.push(
      "Documentary media has not been verified."
    );
  }

  if (
    ["approved", "published"].includes(record.status) &&
    record.finalApprovalFingerprint !==
      record.videoFingerprint
  ) {
    issues.push(
      "Final video approval is missing."
    );
  }

  if (record.status === "published") {
    if (
      record.publicationAuthorized !== true ||
      typeof record.publishedAt !== "string" ||
      !Number.isFinite(
        Date.parse(record.publishedAt)
      )
    ) {
      issues.push(
        "Publication authorization or publication date is missing."
      );
    }
  } else if (
    record.status !== "superseded" &&
    record.publishedAt !== null
  ) {
    issues.push(
      "An unpublished documentary cannot have a publication date."
    );
  }

  return issues;
}

export function planDocumentaryStorage(
  input: DocumentaryProductionInput,
  record: DocumentaryStorageRecord
) {
  const production =
    planDocumentaryProduction(input);

  const issues =
    validateDocumentaryStorageRecord(record);

  if (
    production.sourceFingerprint !==
      record.sourceFingerprint ||
    production.revision !== record.revision ||
    production.season !== record.season
  ) {
    issues.push(
      "Storage record does not match the current production."
    );
  }

  if (
    input.artifacts?.video?.fingerprint !==
      record.videoFingerprint
  ) {
    issues.push(
      "Storage record does not match the production video."
    );
  }

  if (
    production.stage !== "archive-publication" ||
    production.status !== "planned"
  ) {
    issues.push(
      "Production has not reached archive publication review."
    );
  }

  return {
    status:
      issues.length === 0
        ? "storage-plan-prepared" as const
        : "blocked" as const,

    issues,
    bucket: DOCUMENTARY_STORAGE_POLICY.bucket,

    objectPath:
      issues.length === 0
        ? record.objectPath
        : null,

    automaticUploadEnabled: false,
    storageWrites: 0,
    databaseWrites: 0,
    readyForPublication: false,
  };
}

export function evaluateDocumentaryPlayback(
  record: DocumentaryStorageRecord | null
) {
  const issues = record
    ? validateDocumentaryStorageRecord(record)
    : ["No documentary storage record is available."];

  if (record && record.status !== "published") {
    issues.push(
      "Only published documentaries may be considered for playback."
    );
  }

  return {
    status:
      issues.length === 0
        ? "awaiting-playback-activation" as const
        : "unavailable" as const,

    issues,
    playbackEnabled: false,
    downloadEnabled: false,
    videoUrl: null,
    downloadUrl: null,
    signedUrlsCreated: 0,
    storageRequests: 0,
  };
}

export function applyDocumentaryPlayback(
  recap: SeasonRecap,
  record: DocumentaryStorageRecord | null
): SeasonRecap {
  const matchingRecord =
    record?.season === recap.year
      ? record
      : null;

  const playback =
    evaluateDocumentaryPlayback(matchingRecord);

  return {
    ...recap,
    videoUrl: playback.videoUrl,
    downloadUrl: playback.downloadUrl,
  };
}