import {
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
} from "./season-video-final-review";

import type {
  DocumentaryRenderManifest,
} from "./documentary-render-manifest";

import {
  validateDocumentaryRenderManifest,
} from "./documentary-render-manifest";

export const DOCUMENTARY_FACTUAL_REVIEW_POLICY =
  Object.freeze({
    version: "1.0.0",
    maximumClaimsPerScene: 30,
    maximumSourceReferencesPerClaim: 20,
    maximumSourceBytes: 5 * 1024 * 1024,
    requireAllScenesReviewed: true,
    requireNarrationReview: true,
    requireVisualReview: true,
    requireIndependentReviewer: true,
    automaticApprovalEnabled: false,
    automaticPublicationEnabled: false,
  });

export type DocumentaryFactualClaim = {
  claim: string;
  location: "narration" | "visual" | "both";
  verdict: "supported" | "unsupported" | "uncertain";
  sourcePaths: string[];
};

export type DocumentarySceneFinding = {
  sceneIndex: number;
  startSeconds: number;
  endSeconds: number;
  narrationReviewed: boolean;
  visualsReviewed: boolean;
  allClaimsAccountedFor: boolean;
  claims: DocumentaryFactualClaim[];
};

export type DocumentaryReviewFindings = {
  scenes: DocumentarySceneFinding[];
  issues: string[];
};

export type DocumentaryFactualReview = {
  passed: boolean;
  sourceFingerprint: string;
  videoFingerprint: string;
  packageFingerprint: string;
  reviewedAt: string;
  scenesReviewed: number;
  claimsReviewed: number;
};

export function objectRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function nonempty(
  value: unknown,
  maximumLength: number
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maximumLength
  );
}

export function documentarySourcePathExists(
  source: unknown,
  path: string
): boolean {

  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.length > 500
  ) {
    return false;
  }

  const parts = path
    .slice(1)
    .split("/");

  let current: unknown = source;

  for (const raw of parts) {

    if (/~(?![01])/.test(raw)) {
      return false;
    }

    const part = raw
      .replace(/~1/g, "/")
      .replace(/~0/g, "~");

    if (
      part === "__proto__" ||
      part === "constructor" ||
      part === "prototype"
    ) {
      return false;
    }

    if (Array.isArray(current)) {

      if (!/^(0|[1-9]\d*)$/.test(part)) {
        return false;
      }

      const index = Number(part);

      if (
        !Number.isSafeInteger(index) ||
        index < 0 ||
        index >= current.length
      ) {
        return false;
      }

      current = current[index];

    } else if (
      objectRecord(current) &&
      Object.prototype.hasOwnProperty.call(
        current,
        part
      )
    ) {

      current = current[part];

    } else {
      return false;
    }
  }

  return (
    current !== null &&
    current !== undefined &&
    (
      typeof current !== "string" ||
      current.trim().length > 0
    )
  );
}

export function validateDocumentaryFactualFindings(
  input: {
    manifest: DocumentaryRenderManifest;
    source: unknown;
    findings: unknown;
  }
) {

  const issues: string[] = [];

  function rejected(reason: string) {
    return {
      passed: false,
      issues: [reason],
      scenesReviewed: 0,
      claimsReviewed: 0,
    };
  }

  try {

    if (
      validateDocumentaryRenderManifest(
        input.manifest
      ).length > 0
    ) {
      return rejected(
        "Documentary manifest is invalid."
      );
    }

    if (
      !objectRecord(input.source) ||
      !objectRecord(input.findings) ||
      !Array.isArray(input.findings.scenes) ||
      !Array.isArray(input.findings.issues) ||
      input.find# Batch 5F.3 — Documentary Factual Review Integration

<row>
  <badge color="success">Vercel: Green</badge>
  <badge color="warning">GitHub: Checks running</badge>
</row>

Hotfix 5F.2A has successfully deployed to Vercel.

This batch strengthens documentary factual verification before the completed video reaches your commissioner approval queue. It does not change the website layout, introduce another commissioner approval step, or activate paid production.

## File 1 of 4 — Documentary factual review validation

**Create:** `lib/documentary-factual-review.ts`

[Open GitHub file creator](https://github.com/tlaird29/the-boys-league-hq/new/main/lib)

```typescript
import { createHash } from "node:crypto";

import {
  validSeasonVideoIdentity,
  type SeasonVideoIdentity,
} from "./season-video-final-review";

import type {
  DocumentaryRenderManifest,
} from "./documentary-render-manifest";

export const DOCUMENTARY_FACTUAL_REVIEW_POLICY =
  Object.freeze({
    version: "1.0.0",
    requireEveryScene: true,
    requireNarrationReview: true,
    requireVisualReview: true,
    requireSupportingEvidence: true,
    requireIndependentReviewer: true,
    requireExactVideoFingerprint: true,
    maximumSourceBytes: 5 * 1024 * 1024,
    maximumClaimsPerScene: 30,
    maximumVideoBytes: 250 * 1024 * 1024,
    automaticApprovalEnabled: false,
    automaticPublicationEnabled: false,
  });

export type DocumentaryReviewClaim = {
  statement: string;
  medium: "narration" | "visual";
  verdict: "supported" | "unsupported" | "uncertain";
  evidencePaths: string[];
};

export type DocumentarySceneFinding = {
  sceneIndex: number;
  startSeconds: number;
  endSeconds: number;
  narrationReviewed: boolean;
  visualsReviewed: boolean;
  allClaimsAccountedFor: boolean;
  claims: DocumentaryReviewClaim[];
};

export type DocumentaryFactualReview = {
  passed: boolean;
  season: number;
  revision: number;
  sourceFingerprint: string;
  videoFingerprint: string;
  packageFingerprint: string;
  reviewedAt: string;
  reviewedSceneCount: number;
  verifiedClaimCount: number;
};

function object(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

export function documentaryContentFingerprint(
  value: Uint8Array
): string {
  return createHash("sha256")
    .update(value)
    .digest("hex");
}

function validFingerprint(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[a-f0-9]{64}$/.test(value)
  );
}

export function documentaryEvidencePathExists(
  source: unknown,
  path: string
): boolean {
  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.length > 500 ||
    /~(?![01])/u.test(path)
  ) {
    return false;
  }

  const parts = path
    .slice(1)
    .split("/")
    .map(part =>
      part
        .replace(/~1/g, "/")
        .replace(/~0/g, "~")
    );

  let current: unknown = source;

  for (const part of parts) {
    if (
      part === "__proto__" ||
      part === "constructor" ||
      part === "prototype"
    ) {
      return false;
    }

    if (Array.isArray(current)) {
      if (!/^(0|[1-9]\d*)$/.test(part)) {
        return false;
      }

      const index = Number(part);

      if (
        !Number.isSafeInteger(index) ||
        index >= current.length
      ) {
        return false;
      }

      current = current[index];
    } else if (
      object(current) &&
      Object.prototype.hasOwnProperty.call(
        current,
        part
      )
    ) {
      current = current[part];
    } else {
      return false;
    }
  }

  return (
    current !== undefined &&
    current !== null
  );
}

export function validateDocumentarySceneFindings(
  value: unknown,
  manifest: DocumentaryRenderManifest,
  source: unknown
) {
  const issues: string[] = [];

  let verifiedClaimCount = 0;

  let reviewedSceneCount = 0;

  const policy =
    DOCUMENTARY_FACTUAL_REVIEW_POLICY;

  const result = () => ({
    passed: issues.length === 0,

    issues,

    reviewedSceneCount,

    verifiedClaimCount,
  });

  if (
    !Array.isArray(value) ||
    !Array.isArray(manifest.scenes) ||
    manifest.scenes.length < 5 ||
    manifest.scenes.length > 10 ||
    value.length !== manifest.scenes.length
  ) {
    issues.push(
      "Every documentary scene must be reviewed."
    );

    return result();
  }

  let startSeconds = 0;

  for (
    let index = 0;
    index < manifest.scenes.length;
    index++
  ) {
    const scene =
      manifest.scenes[index];

    const finding =
      value[index];

    const endSeconds =
      startSeconds + scene.durationSeconds;

    if (
      !object(finding) ||
      finding.sceneIndex !== index ||
      finding.startSeconds !== startSeconds ||
      finding.endSeconds !== endSeconds ||
      finding.narrationReviewed !== true ||
      finding.visualsReviewed !== true ||
      finding.allClaimsAccountedFor !== true ||
      !Array.isArray(finding.claims) ||
      finding.claims.length >
        policy.maximumClaimsPerScene
    ) {
      issues.push(
        `Scene ${index + 1}: incomplete factual review.`
      );

      startSeconds = endSeconds;

      continue;
    }

    reviewedSceneCount++;

    for (const claim of finding.claims) {
      if (
        !object(claim) ||
        typeof claim.statement !== "string" ||
        !claim.statement.trim() ||
        claim.statement.length > 1000 ||
        (
          claim.medium !== "narration" &&
          claim.medium !== "visual"
        ) ||
        claim.verdict !== "supported" ||
        !Array.isArray(claim.evidencePaths) ||
        claim.evidencePaths.length === 0 ||
        claim.evidencePaths.length > 20 ||
        !claim.evidencePaths.every(
          (path: unknown) =>
            typeof path === "string" &&
            documentaryEvidencePathExists(
              source,
              path
            )
        )
      ) {
        issues.push(
          `Scene ${index + 1}: unsupported or uncertain factual claim.`
        );

        continue;
      }

      verifiedClaimCount++;
    }

    startSeconds = endSeconds;
  }

  if (startSeconds !== 120) {
    issues.push(
      "The factual review does not cover the entire documentary."
    );
  }

  if (verifiedClaimCount === 0) {
    issues.push(
      "No supported historical claims were reviewed."
    );
  }

  return result();
}

export function validDocumentaryFactualReview(
  value: unknown,
  expected: {
    identity: SeasonVideoIdentity;
    packageFingerprint: string;
    sceneCount: number;
    inspectedAt: string;
    now?: number;
  }
): value is DocumentaryFactualReview {
  if (
    !object(value) ||
    !validSeasonVideoIdentity(
      expected.identity
    ) ||
    !validFingerprint(
      expected.packageFingerprint
    )
  ) {
    return false;
  }

  const identity =
    expected.identity;

  const inspectedAt =
    Date.parse(expected.inspectedAt);

  const reviewedAt =
    typeof value.reviewedAt === "string"
      ? Date.parse(value.reviewedAt)
      : NaN;

  return (
    value.passed === true &&
    value.season === identity.season &&
    value.revision === identity.revision &&
    value.sourceFingerprint ===
      identity.sourceFingerprint &&
    value.videoFingerprint ===
      identity.videoFingerprint &&
    value.packageFingerprint ===
      expected.packageFingerprint &&
    value.reviewedSceneCount ===
      expected.sceneCount &&
    typeof value.verifiedClaimCount === "number" &&
    Number.isSafeInteger(
      value.verifiedClaimCount
    ) &&
    value.verifiedClaimCount > 0 &&
    value.verifiedClaimCount <=
      expected.sceneCount *
        DOCUMENTARY_FACTUAL_REVIEW_POLICY
          .maximumClaimsPerScene &&
    Number.isInteger(expected.sceneCount) &&
    expected.sceneCount >= 5 &&
    expected.sceneCount <= 10 &&
    Number.isFinite(inspectedAt) &&
    Number.isFinite(reviewedAt) &&
    reviewedAt >= inspectedAt &&
    reviewedAt <=
      (expected.now ?? Date.now())
  );
}