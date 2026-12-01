import { createHash } from "node:crypto";

import {
  FIRST_SEASON,
  getCurrentArchiveSeason,
} from "../app/season-recaps";

import {
  SEASON_VIDEO_CONFIG,
} from "./season-video-types";

import {
  evaluateDocumentaryArchive,
} from "./documentary-archive-policy";

export const DOCUMENTARY_PRODUCTION_POLICY = {
  version: "1.0.0",

  minimumSeason: FIRST_SEASON,
  maximumSeason: 2100,

  targetDurationSeconds:
    SEASON_VIDEO_CONFIG.durationSeconds,

  width: SEASON_VIDEO_CONFIG.width,
  height: SEASON_VIDEO_CONFIG.height,
  fps: SEASON_VIDEO_CONFIG.fps,

  format: SEASON_VIDEO_CONFIG.format,
  videoCodec: SEASON_VIDEO_CONFIG.videoCodec,
  audioCodec: SEASON_VIDEO_CONFIG.audioCodec,

  minimumNarrationWords: 260,
  maximumNarrationWords: 290,

  minimumScenes: 5,
  maximumScenes: 10,

  requireVerifiedHistory: true,
  requireCompletedSeason: true,
  requireApprovedArchive: true,

  requireScriptApproval: true,
  requireFinalVideoApproval: true,

  requireOriginalNarrationVoice: true,
  requireAuthorizedMedia: true,

  productionRetrievalEnabled: false,
  automaticScriptGenerationEnabled: false,
  automaticNarrationEnabled: false,
  automaticRenderingEnabled: false,
  automaticStorageEnabled: false,
  automaticPublicationEnabled: false,
  automaticEmailEnabled: false,
  automaticSpendingEnabled: false,

  authorizedBudgetCents: 0,
} as const;

export const DOCUMENTARY_PRODUCTION_STAGES = [
  "historical-evidence",
  "script-generation",
  "script-review",
  "narration-production",
  "graphics-production",
  "video-rendering",
  "final-review",
  "publication-authorization",
  "archive-publication",
] as const;

export type DocumentaryProductionStage =
  (typeof DOCUMENTARY_PRODUCTION_STAGES)[number];

export type DocumentaryHistoricalEvidence = {
  season: number;

  archiveRevision: number;
  archiveFingerprint: string;

  fictional: boolean;

  seasonCompleted: boolean;
  historicalCoverageVerified: boolean;
  standingsVerified: boolean;
  playerCoverageVerified: boolean;

  sourceAccessAuthorized: boolean;
  retentionAuthorized: boolean;
  documentaryUseAuthorized: boolean;

  commissionerArchiveApproved: boolean;
};

export type DocumentaryArtifact = {
  revision: number;

  fingerprint: string;

  sourceFingerprint: string;
};

export type DocumentaryApproval = {
  artifactFingerprint: string;

  commissionerApproved: boolean;
};

export type DocumentaryProductionArtifacts = {
  script?: DocumentaryArtifact | null;

  scriptApproval?: DocumentaryApproval | null;

  narration?: DocumentaryArtifact | null;

  narrationVerified?: boolean;

  graphics?: DocumentaryArtifact | null;

  graphicsVerified?: boolean;

  mediaRightsVerified?: boolean;

  video?: DocumentaryArtifact | null;

  videoVerified?: boolean;

  finalApproval?: DocumentaryApproval | null;

  publicationAuthorized?: boolean;
};

export type ExistingDocumentaryProduction = {
  season: number;

  revision: number;

  sourceFingerprint: string;

  status:
    | "draft"
    | "in-production"
    | "approved"
    | "published"
    | "superseded";
};

export type DocumentaryProductionInput = {
  season: number;

  now: Date;

  evidence:
    DocumentaryHistoricalEvidence | null;

  artifacts?:
    DocumentaryProductionArtifacts;

  existingProductions?:
    readonly ExistingDocumentaryProduction[];

  requestedRevision?: number;
};

export function isDocumentaryFingerprint(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[a-f0-9]{64}$/.test(value)
  );
}

function validRevision(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 1
  );
}

export function createDocumentaryFingerprint(
  parts: readonly string[]
): string {
  return createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("hex");
}

export function createDocumentarySourceFingerprint(
  evidence: DocumentaryHistoricalEvidence
): string {
  return createDocumentaryFingerprint([
    "documentary-source-v1",

    String(evidence.season),

    String(evidence.archiveRevision),

    evidence.archiveFingerprint,
  ]);
}

export function createDocumentaryRenderFingerprint(
  scriptFingerprint: string,
  narrationFingerprint: string,
  graphicsFingerprint: string
): string {
  return createDocumentaryFingerprint([
    "documentary-render-v1",

    scriptFingerprint,

    narrationFingerprint,

    graphicsFingerprint,

    String(
      DOCUMENTARY_PRODUCTION_POLICY
        .targetDurationSeconds
    ),

    String(
      DOCUMENTARY_PRODUCTION_POLICY.width
    ),

    String(
      DOCUMENTARY_PRODUCTION_POLICY.height
    ),

    String(
      DOCUMENTARY_PRODUCTION_POLICY.fps
    ),

    DOCUMENTARY_PRODUCTION_POLICY.format,

    DOCUMENTARY_PRODUCTION_POLICY.videoCodec,

    DOCUMENTARY_PRODUCTION_POLICY.audioCodec,
  ]);
}

function validArtifact(
  artifact: DocumentaryArtifact
): boolean {
  return (
    validRevision(artifact.revision) &&

    isDocumentaryFingerprint(
      artifact.fingerprint
    ) &&

    isDocumentaryFingerprint(
      artifact.sourceFingerprint
    )
  );
}

function approvedArtifact(
  approval:
    DocumentaryApproval | null | undefined,

  artifact:
    DocumentaryArtifact
): boolean {
  return (
    approval?.commissionerApproved === true &&

    approval.artifactFingerprint ===
      artifact.fingerprint
  );
}

export function planDocumentaryProduction(
  input: DocumentaryProductionInput
) {
  const restrictions = {
    productionActivationEnabled: false,

    automaticScriptGenerationEnabled: false,
    automaticNarrationEnabled: false,
    automaticRenderingEnabled: false,
    automaticStorageEnabled: false,
    automaticPublicationEnabled: false,
    automaticEmailEnabled: false,
    automaticSpendingEnabled: false,

    readyForExecution: false,
    readyForRendering: false,
    readyForPublication: false,

    yahooRequests: 0,
    aiRequests: 0,
    narrationRequests: 0,
    renderingRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    emailsSent: 0,
    amountSpentCents: 0,
  } as const;

  const base = {
    season: input.season,

    policyVersion:
      DOCUMENTARY_PRODUCTION_POLICY.version,

    ...restrictions,
  };

  function result(
    status:
      | "blocked"
      | "waiting"
      | "planned"
      | "already-published"
      | "revision-review-required",

    stage: DocumentaryProductionStage,

    blockers: string[],

    sourceFingerprint: string | null = null,

    revision: number | null = null
  ) {
    return {
      ...base,

      status,
      stage,
      blockers,

      sourceFingerprint,
      revision,

      productionKey:
        sourceFingerprint !== null &&
        revision !== null

          ? createDocumentaryFingerprint([
              "documentary-production-v1",

              String(input.season),

              sourceFingerprint,

              String(revision),
            ])

          : null,
    };
  }

  if (
    !(input.now instanceof Date) ||

    !Number.isFinite(
      input.now.getTime()
    )
  ) {
    return result(
      "blocked",
      "historical-evidence",
      ["Invalid production date."]
    );
  }

  const activeSeason =
    getCurrentArchiveSeason(input.now);

  if (
    !Number.isInteger(input.season) ||

    input.season <
      DOCUMENTARY_PRODUCTION_POLICY
        .minimumSeason ||

    input.season >
      DOCUMENTARY_PRODUCTION_POLICY
        .maximumSeason ||

    input.season > activeSeason
  ) {
    return result(
      "blocked",
      "historical-evidence",
      ["Invalid documentary season."]
    );
  }

  const evidence = input.evidence;

  if (!evidence) {
    return result(
      "waiting",
      "historical-evidence",
      [
        "Verified historical evidence is unavailable.",
      ]
    );
  }

  if (
    evidence.season !== input.season ||

    !validRevision(
      evidence.archiveRevision
    ) ||

    !isDocumentaryFingerprint(
      evidence.archiveFingerprint
    )
  ) {
    return result(
      "blocked",
      "historical-evidence",
      [
        "Invalid historical archive identity.",
      ]
    );
  }

  const historicalBlockers: string[] = [];

  if (evidence.fictional !== false) {
    historicalBlockers.push(
      "Fictional data cannot enter official documentary production."
    );
  }

  if (evidence.seasonCompleted !== true) {
    historicalBlockers.push(
      "Season completion is not verified."
    );
  }

  if (
    evidence.historicalCoverageVerified
      !== true
  ) {
    historicalBlockers.push(
      "Historical matchup coverage is incomplete."
    );
  }

  if (evidence.standingsVerified !== true) {
    historicalBlockers.push(
      "Final standings are not verified."
    );
  }

  if (
    evidence.playerCoverageVerified
      !== true
  ) {
    historicalBlockers.push(
      "Historical player coverage is incomplete."
    );
  }

  if (
    evidence.sourceAccessAuthorized
      !== true
  ) {
    historicalBlockers.push(
      "Historical source access is not authorized."
    );
  }

  if (
    evidence.retentionAuthorized
      !== true
  ) {
    historicalBlockers.push(
      "Historical retention is not authorized."
    );
  }

  if (
    evidence.documentaryUseAuthorized
      !== true
  ) {
    historicalBlockers.push(
      "Documentary use of historical data is not authorized."
    );
  }

  if (
    evidence.commissionerArchiveApproved
      !== true
  ) {
    historicalBlockers.push(
      "Commissioner archive approval is required."
    );
  }

  if (historicalBlockers.length > 0) {
    return result(
      "blocked",
      "historical-evidence",
      historicalBlockers
    );
  }

  const sourceFingerprint =
    createDocumentarySourceFingerprint(
      evidence
    );

  const existing =
    (input.existingProductions ?? [])
      .filter(
        production =>
          production.season === input.season
      );

  const revisions = new Set<number>();

  for (const production of existing) {
    if (
      !validRevision(production.revision) ||

      !isDocumentaryFingerprint(
        production.sourceFingerprint
      ) ||

      revisions.has(production.revision) ||

      ![
        "draft",
        "in-production",
        "approved",
        "published",
        "superseded",
      ].includes(production.status)
    ) {
      return result(
        "blocked",
        "historical-evidence",
        [
          "Existing documentary revisions require reconciliation.",
        ],
        sourceFingerprint
      );
    }

    revisions.add(production.revision);
  }

  const active =
    existing.filter(
      production =>
        production.status !== "superseded"
    );

  if (active.length > 1) {
    return result(
      "blocked",
      "historical-evidence",
      [
        "Multiple active documentary revisions require reconciliation.",
      ],
      sourceFingerprint
    );
  }

  const activeProduction = active[0];

  if (activeProduction) {
    if (
      activeProduction.sourceFingerprint !==
        sourceFingerprint
    ) {
      return result(
        "revision-review-required",
        "historical-evidence",
        [
          "The historical archive has changed.",
          "An existing documentary cannot be overwritten automatically.",
        ],
        sourceFingerprint
      );
    }

    if (
      input.requestedRevision !== undefined &&

      input.requestedRevision !==
        activeProduction.revision
    ) {
      return result(
        "revision-review-required",
        "historical-evidence",
        [
          "A different documentary revision already exists.",
        ],
        sourceFingerprint
      );
    }

    if (
      activeProduction.status === "published"
    ) {
      return result(
        "already-published",
        "archive-publication",
        [],
        sourceFingerprint,
        activeProduction.revision
      );
    }
  }

  const nextRevision =
    Math.max(
      0,
      ...existing.map(
        production => production.revision
      )
    ) + 1;

  const revision =
    input.requestedRevision ??
    activeProduction?.revision ??
    nextRevision;

  if (
    !validRevision(revision) ||

    (
      !activeProduction &&
      revision !== nextRevision
    )
  ) {
    return result(
      "blocked",
      "historical-evidence",
      [
        "Invalid documentary revision sequence.",
      ],
      sourceFingerprint
    );
  }

  if (
    !activeProduction &&

    existing.some(
      production =>
        production.status === "superseded" &&

        production.sourceFingerprint ===
          sourceFingerprint
    )
  ) {
    return result(
      "revision-review-required",
      "historical-evidence",
      [
        "This source matches a superseded documentary.",
        "Explicit revision review is required.",
      ],
      sourceFingerprint,
      revision
    );
  }

  function stageResult(
    stage: DocumentaryProductionStage,

    blockers: string[] = [],

    status:
      | "blocked"
      | "waiting"
      | "planned" = "planned"
  ) {
    return result(
      status,
      stage,
      blockers,
      sourceFingerprint,
      revision
    );
  }

  const artifacts =
    input.artifacts ?? {};

  const script = artifacts.script;

  if (!script) {
    return stageResult(
      "script-generation"
    );
  }

  if (
    !validArtifact(script) ||

    script.revision !== revision ||

    script.sourceFingerprint !==
      sourceFingerprint
  ) {
    return stageResult(
      "script-generation",
      [
        "Script does not match the current documentary source and revision.",
      ],
      "blocked"
    );
  }

  if (
    !approvedArtifact(
      artifacts.scriptApproval,
      script
    )
  ) {
    return stageResult(
      "script-review",
      [
        "Commissioner approval of the current script is required.",
      ],
      "waiting"
    );
  }

  const narration = artifacts.narration;

  if (!narration) {
    return stageResult(
      "narration-production"
    );
  }

  if (
    !validArtifact(narration) ||

    narration.revision !== revision ||

    narration.sourceFingerprint !==
      script.fingerprint
  ) {
    return stageResult(
      "narration-production",
      [
        "Narration does not match the approved script.",
      ],
      "blocked"
    );
  }

  if (
    artifacts.narrationVerified !== true
  ) {
    return stageResult(
      "narration-production",
      [
        "Narration synchronization must be verified.",
      ],
      "waiting"
    );
  }

  const graphics = artifacts.graphics;

  if (!graphics) {
    return stageResult(
      "graphics-production"
    );
  }

  if (
    !validArtifact(graphics) ||

    graphics.revision !== revision ||

    graphics.sourceFingerprint !==
      script.fingerprint
  ) {
    return stageResult(
      "graphics-production",
      [
        "Graphics do not match the approved script.",
      ],
      "blocked"
    );
  }

  if (
    artifacts.graphicsVerified !== true ||

    artifacts.mediaRightsVerified !== true
  ) {
    return stageResult(
      "graphics-production",
      [
        "Graphics and media usage rights must be verified.",
      ],
      "waiting"
    );
  }

  const renderFingerprint =
    createDocumentaryRenderFingerprint(
      script.fingerprint,
      narration.fingerprint,
      graphics.fingerprint
    );

  const video = artifacts.video;

  if (!video) {
    return stageResult(
      "video-rendering"
    );
  }

  if (
    !validArtifact(video) ||

    video.revision !== revision ||

    video.sourceFingerprint !==
      renderFingerprint
  ) {
    return stageResult(
      "video-rendering",
      [
        "Video does not match the current approved production assets.",
      ],
      "blocked"
    );
  }

  if (artifacts.videoVerified !== true) {
    return stageResult(
      "video-rendering",
      [
        "Rendered video must pass technical verification.",
      ],
      "waiting"
    );
  }

  if (
    !approvedArtifact(
      artifacts.finalApproval,
      video
    )
  ) {
    return stageResult(
      "final-review",
      [
        "Commissioner approval of the current video is required.",
      ],
      "waiting"
    );
  }

  const archiveReadiness =
    evaluateDocumentaryArchive({
      season: input.season,

      fictional: false,

      seasonCompleted: true,

      historyVerified: true,

      scriptApproved: true,

      audioVerified: true,

      videoVerified: true,

      finalVideoApproved: true,

      publicationAuthorized:
        artifacts.publicationAuthorized
          === true,
    });

  if (
    !archiveReadiness.requirementsSatisfied
  ) {
    return stageResult(
      "publication-authorization",

      archiveReadiness.blockers,

      "waiting"
    );
  }

  return stageResult(
    "archive-publication",
    [
      "All documentary evidence requirements are satisfied.",
      "Production publication remains disabled.",
    ]
  );
}

export function getDocumentaryProductionReadiness() {
  return {
    policy:
      DOCUMENTARY_PRODUCTION_POLICY,

    stages:
      DOCUMENTARY_PRODUCTION_STAGES,

    status:
      "blocked-pending-production-activation",

    requirements: [
      "Verified historical source access",
      "Authorized historical retention",
      "Authorized documentary use",
      "Approved historical archive",
      "Evidence-grounded script generation",
      "Commissioner script approval",
      "Authorized original narration voice",
      "Verified synchronized narration",
      "Verified graphics and media rights",
      "Verified video rendering",
      "Authorized production storage",
      "Distributed production coordination",
      "Commissioner final video approval",
      "Publication authorization",
      "Approved production budget",
      "Production activation approval",
    ],

    productionActivationEnabled: false,

    readyForExecution: false,

    readyForPublication: false,

    authorizedBudgetCents: 0,

    yahooRequests: 0,
    aiRequests: 0,
    narrationRequests: 0,
    renderingRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    emailsSent: 0,
    amountSpentCents: 0,
  } as const;
}