
import { createHash } from "node:crypto";

import {
  validateDocumentaryRenderManifest,
  type DocumentaryRenderManifest,
} from "./documentary-render-manifest";

import {
  historicalFinaleExecutionKey,
  validHistoricalFinaleIdentity,
  type HistoricalFinaleExecutionIdentity,
} from "./historical-finale-execution-identity";

export type DocumentaryRenderAsset = {
  filename: string;
  sha256: string;
  sizeBytes: number;
};

export type DocumentaryRenderPackage = {
  identity: HistoricalFinaleExecutionIdentity;
  manifest: DocumentaryRenderManifest;
  assets: DocumentaryRenderAsset[];
  approvedAwardRevision: string;
  archiveRevision: string;
  factualReviewPassed: boolean;
  assetRightsVerified: boolean;
  narrationVerified: boolean;
};

export function prepareDocumentaryRenderPackage(
  input: DocumentaryRenderPackage
) {
  const errors =
    validateDocumentaryRenderManifest(
      input.manifest
    );

  if (
    !validHistoricalFinaleIdentity(
      input.identity
    ) ||
    input.identity.action !==
      "produce-documentary" ||
    input.identity.season !==
      input.manifest.season
  ) {
    errors.push(
      "Invalid documentary execution identity."
    );
  }

  if (
    !input.approvedAwardRevision?.trim() ||
    !input.archiveRevision?.trim()
  ) {
    errors.push(
      "Approved award and archive revisions are required."
    );
  }

  if (
    input.factualReviewPassed !== true ||
    input.assetRightsVerified !== true ||
    input.narrationVerified !== true
  ) {
    errors.push(
      "Documentary content verification is incomplete."
    );
  }

  const requiredAssets = new Set([
    input.manifest.narration,
    ...input.manifest.scenes.map(
      scene => scene.image
    ),
  ]);

  const suppliedAssets = new Set<string>();

  for (const asset of input.assets) {

    if (suppliedAssets.has(asset.filename)) {
      errors.push(
        `Duplicate asset: ${asset.filename}`
      );
    }

    suppliedAssets.add(asset.filename);

    if (
      !requiredAssets.has(asset.filename) ||
      !/^[a-f0-9]{64}$/.test(asset.sha256) ||
      !Number.isSafeInteger(asset.sizeBytes) ||
      asset.sizeBytes <= 0 ||
      asset.sizeBytes > 100 * 1024 * 1024
    ) {
      errors.push(
        `Invalid asset: ${asset.filename}`
      );
    }
  }

  for (const filename of requiredAssets) {
    if (!suppliedAssets.has(filename)) {
      errors.push(
        `Missing asset: ${filename}`
      );
    }
  }

  if (errors.length > 0) {
    return {
      status: "blocked" as const,
      errors,
      packageFingerprint: null,
      executionKey: null,
      readyForRendering: false,
      renderingPerformed: false,
      amountSpentCents: 0,
    };
  }

  const packageFingerprint =
    createHash("sha256")
      .update(JSON.stringify({
        identity: input.identity,
        manifest: input.manifest,
        approvedAwardRevision:
          input.approvedAwardRevision,
        archiveRevision:
          input.archiveRevision,
        assets: [...input.assets].sort(
          (a, b) =>
            a.filename.localeCompare(b.filename)
        ),
      }))
      .digest("hex");

  return {
    status: "prepared" as const,
    errors: [],
    packageFingerprint,
    executionKey:
      historicalFinaleExecutionKey(
        input.identity
      ),
    readyForRendering: true,
    renderingPerformed: false,
    amountSpentCents: 0,
  };
}
