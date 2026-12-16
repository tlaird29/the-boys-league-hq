import "server-only";

import { createHash } from "node:crypto";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  DOCUMENTARY_STORAGE_POLICY,
  getDocumentaryObjectPath,
  validateDocumentaryStorageRecord,
  type DocumentaryStorageRecord,
} from "./documentary-storage";

import {
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
} from "./season-video-final-review";

export const DOCUMENTARY_PRIVATE_STORAGE_POLICY =
  Object.freeze({
    bucket:
      DOCUMENTARY_STORAGE_POLICY.bucket,

    maximumBytes:
      DOCUMENTARY_STORAGE_POLICY.maximumFileBytes,

    immutableUpload: true,

    readBackVerificationRequired: true,

    publicBucketAllowed: false,

    productionUploadEnabled: false,

    productionStorageVerified: false,

    signedPlaybackEnabled: false,

    automaticPublicationEnabled: false,
  });

function hash(
  bytes: Uint8Array
): string {
  return createHash("sha256")
    .update(bytes)
    .digest("hex");
}

export function getDocumentaryPrivateStorageReadiness() {
  const access =
    getHistoricalAccessPolicy();

  const blockers: string[] = [];

  if (
    !access.historicalRecordStorageAllowed ||
    !access.documentaryProductionAllowed
  ) {
    blockers.push(
      "Authorized documentary storage is required."
    );
  }

  if (
    !DOCUMENTARY_PRIVATE_STORAGE_POLICY
      .productionStorageVerified
  ) {
    blockers.push(
      "Private storage requires production verification."
    );
  }

  if (
    !DOCUMENTARY_PRIVATE_STORAGE_POLICY
      .productionUploadEnabled ||
    process.env.DOCUMENTARY_PRIVATE_UPLOAD !==
      "enabled"
  ) {
    blockers.push(
      "Automatic documentary uploads are disabled."
    );
  }

  const reference =
    process.env
      .HISTORICAL_FINALE_AUTHORIZATION_REFERENCE
      ?.trim();

  if (
    !reference ||
    reference.length > 500
  ) {
    blockers.push(
      "Verified authorization reference required."
    );
  }

  return {
    ready:
      blockers.length === 0,

    blockers,

    bucket:
      DOCUMENTARY_PRIVATE_STORAGE_POLICY.bucket,

    publicAccessEnabled: false,

    automaticPublicationEnabled: false,
  };
}

export function buildVerifiedDocumentaryStorageRecord(
  identity: SeasonVideoIdentity,
  bytes: Uint8Array
): DocumentaryStorageRecord | null {

  if (
    !validSeasonVideoIdentity(identity) ||
    bytes.byteLength < 12 ||
    bytes.byteLength >
      DOCUMENTARY_PRIVATE_STORAGE_POLICY
        .maximumBytes ||
    Buffer.from(
      bytes.subarray(4, 8)
    ).toString("ascii") !== "ftyp" ||
    hash(bytes) !==
      identity.videoFingerprint
  ) {
    return null;
  }

  const record: DocumentaryStorageRecord = {
    season:
      identity.season,

    revision:
      identity.revision,

    sourceFingerprint:
      identity.sourceFingerprint,

    videoFingerprint:
      identity.videoFingerprint,

    objectPath:
      getDocumentaryObjectPath(
        identity.season,
        identity.revision,
        identity.videoFingerprint
      ),

    byteLength:
      bytes.byteLength,

    contentType:
      "video/mp4",

    status:
      "verified",

    mediaVerified:
      true,

    finalApprovalFingerprint:
      null,

    publicationAuthorized:
      false,

    publishedAt:
      null,
  };

  if (
    validateDocumentaryStorageRecord(
      record
    ).length !== 0
  ) {
    return null;
  }

  return record;
}

export async function uploadVerifiedDocumentaryPrivately(
  client: SupabaseClient,
  input: {
    identity: SeasonVideoIdentity;
    bytes: Buffer;
    independentTechnicalReviewPassed: boolean;
    independentFactualReviewPassed: boolean;
  }
) {
  const result = (
    status: string,
    record: DocumentaryStorageRecord | null = null,
    uploadAttempts = 0
  ) => ({
    status,
    record,
    uploadAttempts,

    privateStorageVerified:
      record !== null,

    storedVideoFingerprint:
      record?.videoFingerprint ?? null,

    publicUrl: null,

    signedUrl: null,

    published: false,
  });

  const readiness =
    getDocumentaryPrivateStorageReadiness();

  if (!readiness.ready) {
    return result("blocked");
  }

  if (
    input.independentTechnicalReviewPassed !== true ||
    input.independentFactualReviewPassed !== true
  ) {
    return result(
      "verification-required"
    );
  }

  const record =
    buildVerifiedDocumentaryStorageRecord(
      input.identity,
      input.bytes
    );

  if (!record) {
    return result(
      "invalid-media"
    );
  }

  let uploadAttempts = 0;

  try {
    const bucketName =
      DOCUMENTARY_PRIVATE_STORAGE_POLICY.bucket;

    const bucketBefore =
      await client.storage.getBucket(
        bucketName
      );

    if (
      bucketBefore.error ||
      !bucketBefore.data ||
      bucketBefore.data.public !== false
    ) {
      return result(
        "private-bucket-required"
      );
    }

    const bucket =
      client.storage.from(
        bucketName
      );

    uploadAttempts = 1;

    // Never replace an existing object.
    // A conflicting upload is reconciled by
    // downloading and hashing the stored bytes.

    try {
      await bucket.upload(
        record.objectPath,
        input.bytes,
        {
          contentType: "video/mp4",
          cacheControl: "0",
          upsert: false,
        }
      );

    } catch {
      // Do not retry an uncertain upload.
      // Continue only to read-back verification.
    }

    const stored =
      await bucket.download(
        record.objectPath
      );

    if (
      stored.error ||
      !stored.data ||
      stored.data.size !==
        record.byteLength
    ) {
      return result(
        "reconciliation-required",
        null,
        uploadAttempts
      );
    }

    const storedBytes =
      Buffer.from(
        await stored.data.arrayBuffer()
      );

    if (
      hash(storedBytes) !==
        record.videoFingerprint
    ) {
      return result(
        "storage-fingerprint-mismatch",
        null,
        uploadAttempts
      );
    }

    const bucketAfter =
      await client.storage.getBucket(
        bucketName
      );

    if (
      bucketAfter.error ||
      !bucketAfter.data ||
      bucketAfter.data.public !== false
    ) {
      return result(
        "private-bucket-required",
        null,
        uploadAttempts
      );
    }

    return result(
      "verified",
      record,
      uploadAttempts
    );

  } catch {
    return result(
      "reconciliation-required",
      null,
      uploadAttempts
    );
  }
}