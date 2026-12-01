import {
  createDocumentaryFingerprint,
  createDocumentaryRenderFingerprint,
  isDocumentaryFingerprint,
  planDocumentaryProduction,
  type DocumentaryArtifact,
} from "./documentary-production";

import {
  SEASON_VIDEO_CONFIG,
} from "./season-video-types";

import {
  buildDocumentaryNarrationPlan,
  validateNarrationPlan,
  type DocumentaryNarrationInput,
  type DocumentaryNarrationPlan,
  type DocumentaryNarrationCue,
} from "./documentary-narration";

import {
  buildDocumentaryGraphicsPlan,
  validateGraphicsPlan,
  type DocumentaryGraphicsPlan,
  type DocumentaryGraphicCue,
} from "./documentary-graphics";

export const DOCUMENTARY_COMPOSITION_POLICY = {
  version: "1.0.0",
  width: SEASON_VIDEO_CONFIG.width,
  height: SEASON_VIDEO_CONFIG.height,
  fps: SEASON_VIDEO_CONFIG.fps,
  durationSeconds:
    SEASON_VIDEO_CONFIG.durationSeconds,
  format: SEASON_VIDEO_CONFIG.format,
  videoCodec: SEASON_VIDEO_CONFIG.videoCodec,
  audioCodec: SEASON_VIDEO_CONFIG.audioCodec,
  requireVerifiedAudio: true,
  requireVerifiedGraphics: true,
  requireVerifiedMediaRights: true,
  requireFinalApproval: true,
  automaticRenderingEnabled: false,
  automaticPublicationEnabled: false,
  authorizedBudgetCents: 0,
} as const;

export type DocumentaryCompositionScene = {
  sceneId: string;
  startFrame: number;
  endFrame: number;
  durationFrames: number;
  narration: DocumentaryNarrationCue;
  graphics: DocumentaryGraphicCue;
};

export type DocumentaryComposition = {
  season: number;
  revision: number;
  title: string;
  scriptFingerprint: string;
  narrationPlanFingerprint: string;
  graphicsPlanFingerprint: string;
  fingerprint: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  durationSeconds: number;
  format: "mp4";
  videoCodec: "h264";
  audioCodec: "aac";
  outputFilename: string;
  scenes: DocumentaryCompositionScene[];
  status: "planned";
  videoRendered: false;
  readyForRendering: false;
  readyForPublication: false;
};

export type DocumentaryAudioMeasurement = {
  sceneId: string;
  contentFingerprint: string;
  speechDurationMs: number;
  sampleRate: number;
  channels: number;
};

export type DocumentaryAudioReceipt = {
  planFingerprint: string;
  originalVoiceVerified: boolean;
  usageRightsVerified: boolean;
  measurements: readonly DocumentaryAudioMeasurement[];
};

export type DocumentaryGraphicsMeasurement = {
  sceneId: string;
  contentFingerprint: string;
  width: number;
  height: number;
  fps: number;
  frameCount: number;
};

export type DocumentaryGraphicsReceipt = {
  planFingerprint: string;
  graphicsVerified: boolean;
  mediaRightsVerified: boolean;
  measurements: readonly DocumentaryGraphicsMeasurement[];
};

export function buildDocumentaryComposition(
  input: DocumentaryNarrationInput
) {
  const restrictions = {
    aiRequests: 0,
    narrationRequests: 0,
    renderingRequests: 0,
    externalMediaRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    amountSpentCents: 0,
    readyForRendering: false,
    readyForPublication: false,
  } as const;

  function blocked(issues: string[]) {
    return {
      status: "blocked" as const,
      issues,
      composition: null,
      narration: null,
      graphics: null,
      ...restrictions,
    };
  }

  const narration =
    buildDocumentaryNarrationPlan(input);

  if (!narration.plan) {
    return blocked(narration.issues);
  }

  const graphics =
    buildDocumentaryGraphicsPlan(input);

  if (!graphics.plan) {
    return blocked(graphics.issues);
  }

  const script = input.script;

  const scenes: DocumentaryCompositionScene[] = [];

  let cursor = 0;

  for (const scene of script.scenes) {
    const audioCue = narration.plan.cues.find(
      cue => cue.sceneId === scene.id
    );

    const graphicCue = graphics.plan.cues.find(
      cue => cue.sceneId === scene.id
    );

    if (!audioCue || !graphicCue) {
      return blocked([
        `Missing composition asset: ${scene.id}`,
      ]);
    }

    if (
      scene.startFrame !== cursor ||
      graphicCue.startFrame !== scene.startFrame ||
      graphicCue.endFrame !== scene.endFrame ||
      audioCue.startMs !== scene.startSeconds * 1000 ||
      audioCue.endMs !== scene.endSeconds * 1000
    ) {
      return blocked([
        `Composition synchronization failed: ${scene.id}`,
      ]);
    }

    scenes.push({
      sceneId: scene.id,
      startFrame: scene.startFrame,
      endFrame: scene.endFrame,

      durationFrames:
        scene.endFrame - scene.startFrame,

      narration: audioCue,
      graphics: graphicCue,
    });

    cursor = scene.endFrame;
  }

  const expectedFrames =
    DOCUMENTARY_COMPOSITION_POLICY.durationSeconds *
    DOCUMENTARY_COMPOSITION_POLICY.fps;

  if (cursor !== expectedFrames) {
    return blocked([
      "Documentary composition must total exactly 3600 frames.",
    ]);
  }

  const identity: Omit<
    DocumentaryComposition,
    "fingerprint"
  > = {
    season: script.season,
    revision: script.revision,
    title: script.title,
    scriptFingerprint: script.fingerprint,

    narrationPlanFingerprint:
      narration.plan.fingerprint,

    graphicsPlanFingerprint:
      graphics.plan.fingerprint,

    width: DOCUMENTARY_COMPOSITION_POLICY.width,
    height: DOCUMENTARY_COMPOSITION_POLICY.height,
    fps: DOCUMENTARY_COMPOSITION_POLICY.fps,
    totalFrames: expectedFrames,

    durationSeconds:
      DOCUMENTARY_COMPOSITION_POLICY.durationSeconds,

    format: DOCUMENTARY_COMPOSITION_POLICY.format,
    videoCodec: DOCUMENTARY_COMPOSITION_POLICY.videoCodec,
    audioCodec: DOCUMENTARY_COMPOSITION_POLICY.audioCodec,

    outputFilename:
      `the-boys-${script.season}-` +
      `documentary-r${script.revision}.mp4`,

    scenes,
    status: "planned",
    videoRendered: false,
    readyForRendering: false,
    readyForPublication: false,
  };

  return {
    status: "planned" as const,
    issues: [],

    composition: {
      ...identity,

      fingerprint:
        createDocumentaryFingerprint([
          "documentary-composition-v1",
          JSON.stringify(identity),
        ]),
    },

    narration: narration.plan,
    graphics: graphics.plan,
    ...restrictions,
  };
}

export function validateDocumentaryComposition(
  composition: DocumentaryComposition,
  input: DocumentaryNarrationInput
): string[] {
  const expected =
    buildDocumentaryComposition(input);

  if (!expected.composition) {
    return expected.issues;
  }

  if (
    JSON.stringify(composition) !==
    JSON.stringify(expected.composition)
  ) {
    return [
      "Composition differs from the approved media plan.",
    ];
  }

  return [];
}

export function inspectDocumentaryAudioReceipt(
  plan: DocumentaryNarrationPlan,
  receipt: DocumentaryAudioReceipt
): string[] {
  const issues: string[] = [];

  if (
    receipt.planFingerprint !== plan.fingerprint ||
    receipt.originalVoiceVerified !== true ||
    receipt.usageRightsVerified !== true
  ) {
    issues.push(
      "Audio identity or voice usage rights are invalid."
    );
  }

  if (
    receipt.measurements.length !== plan.cues.length
  ) {
    issues.push(
      "Audio scene coverage is incomplete."
    );
  }

  const seen = new Set<string>();

  for (const measurement of receipt.measurements) {
    const cue = plan.cues.find(
      item => item.sceneId === measurement.sceneId
    );

    if (
      !cue ||
      seen.has(measurement.sceneId)
    ) {
      issues.push(
        "Unknown or duplicate audio scene."
      );

      continue;
    }

    seen.add(measurement.sceneId);

    if (
      !isDocumentaryFingerprint(
        measurement.contentFingerprint
      ) ||
      !Number.isSafeInteger(
        measurement.speechDurationMs
      ) ||
      measurement.speechDurationMs <= 0 ||
      measurement.speechDurationMs >
        cue.speechBudgetMs ||
      cue.words * 60000 /
        measurement.speechDurationMs > 180 ||
      measurement.sampleRate !== plan.sampleRate ||
      measurement.channels !== plan.channels
    ) {
      issues.push(
        `Invalid audio measurement: ${cue.sceneId}`
      );
    }
  }

  return issues;
}

export function inspectDocumentaryGraphicsReceipt(
  plan: DocumentaryGraphicsPlan,
  receipt: DocumentaryGraphicsReceipt
): string[] {
  const issues: string[] = [];

  if (
    receipt.planFingerprint !== plan.fingerprint ||
    receipt.graphicsVerified !== true ||
    receipt.mediaRightsVerified !== true
  ) {
    issues.push(
      "Graphics identity or media usage rights are invalid."
    );
  }

  if (
    receipt.measurements.length !== plan.cues.length
  ) {
    issues.push(
      "Graphics scene coverage is incomplete."
    );
  }

  const seen = new Set<string>();

  for (const measurement of receipt.measurements) {
    const cue = plan.cues.find(
      item => item.sceneId === measurement.sceneId
    );

    if (
      !cue ||
      seen.has(measurement.sceneId)
    ) {
      issues.push(
        "Unknown or duplicate graphics scene."
      );

      continue;
    }

    seen.add(measurement.sceneId);

    if (
      !isDocumentaryFingerprint(
        measurement.contentFingerprint
      ) ||
      measurement.width !== plan.width ||
      measurement.height !== plan.height ||
      measurement.fps !== plan.fps ||
      measurement.frameCount !==
        cue.endFrame - cue.startFrame
    ) {
      issues.push(
        `Invalid graphics measurement: ${cue.sceneId}`
      );
    }
  }

  return issues;
}

export function simulateDocumentaryRenderHandoff(
  input: DocumentaryNarrationInput,
  narration: DocumentaryNarrationPlan,
  graphics: DocumentaryGraphicsPlan,
  composition: DocumentaryComposition,
  audioReceipt: DocumentaryAudioReceipt,
  graphicsReceipt: DocumentaryGraphicsReceipt
) {
  const issues = [
    ...validateNarrationPlan(narration, input),

    ...validateGraphicsPlan(graphics, input),

    ...validateDocumentaryComposition(
      composition,
      input
    ),

    ...inspectDocumentaryAudioReceipt(
      narration,
      audioReceipt
    ),

    ...inspectDocumentaryGraphicsReceipt(
      graphics,
      graphicsReceipt
    ),
  ];

  const restrictions = {
    simulationOnly: true,
    actualMediaVerified: false,
    renderingRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    amountSpentCents: 0,
    readyForRendering: false,
    readyForPublication: false,
  } as const;

  if (issues.length > 0) {
    return {
      status: "blocked" as const,
      issues,
      renderFingerprint: null,
      simulatedProductionStage: null,
      ...restrictions,
    };
  }

  const audioMeasurements =
    narration.cues.map(
      cue =>
        audioReceipt.measurements.find(
          item => item.sceneId === cue.sceneId
        )
    );

  const graphicMeasurements =
    graphics.cues.map(
      cue =>
        graphicsReceipt.measurements.find(
          item => item.sceneId === cue.sceneId
        )
    );

  const narrationArtifact: DocumentaryArtifact = {
    revision: input.script.revision,

    sourceFingerprint:
      input.script.fingerprint,

    fingerprint:
      createDocumentaryFingerprint([
        "simulated-narration-artifact-v1",
        narration.fingerprint,
        JSON.stringify(audioMeasurements),
      ]),
  };

  const graphicsArtifact: DocumentaryArtifact = {
    revision: input.script.revision,

    sourceFingerprint:
      input.script.fingerprint,

    fingerprint:
      createDocumentaryFingerprint([
        "simulated-graphics-artifact-v1",
        graphics.fingerprint,
        JSON.stringify(graphicMeasurements),
      ]),
  };

  const production =
    planDocumentaryProduction({
      ...input.production,

      artifacts: {
        script: input.script.artifact,
        scriptApproval: input.approval,
        narration: narrationArtifact,
        narrationVerified: true,
        graphics: graphicsArtifact,
        graphicsVerified: true,
        mediaRightsVerified: true,
      },
    });

  if (
    production.status !== "planned" ||
    production.stage !== "video-rendering"
  ) {
    return {
      status: "blocked" as const,
      issues: production.blockers,
      renderFingerprint: null,
      simulatedProductionStage: production.stage,
      ...restrictions,
    };
  }

  return {
    status: "simulation-passed" as const,
    issues: [],

    renderFingerprint:
      createDocumentaryRenderFingerprint(
        input.script.fingerprint,
        narrationArtifact.fingerprint,
        graphicsArtifact.fingerprint
      ),

    simulatedProductionStage: production.stage,
    ...restrictions,
  };
}