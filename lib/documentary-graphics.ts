import {
  createDocumentaryFingerprint,
} from "./documentary-production";

import {
  SEASON_VIDEO_CONFIG,
  type VideoGraphic,
} from "./season-video-types";

import {
  buildDocumentaryNarrationPlan,
  type DocumentaryNarrationInput,
} from "./documentary-narration";

export const DOCUMENTARY_GRAPHICS_POLICY = {
  version: "1.0.0",
  width: SEASON_VIDEO_CONFIG.width,
  height: SEASON_VIDEO_CONFIG.height,
  fps: SEASON_VIDEO_CONFIG.fps,
  safeMarginX: 96,
  safeMarginY: 54,
  maximumHeadlineCharacters: 200,
  maximumEvidenceCharacters: 1200,
  maximumTransitionFrames: 18,
  externalMediaEnabled: false,
  automaticRenderingEnabled: false,
  authorizedBudgetCents: 0,
} as const;

export type DocumentaryTransition =
  | "fade"
  | "scoreboard-wipe"
  | "flash"
  | "slide";

export type DocumentaryAnimation =
  | "title-rise"
  | "standings-slide"
  | "score-reveal"
  | "bracket-reveal"
  | "banner-raise"
  | "award-reveal"
  | "rivalry-reveal"
  | "logo-fade";

export type DocumentaryGraphicCue = {
  sceneId: string;
  graphic: VideoGraphic;
  animation: DocumentaryAnimation;
  transition: DocumentaryTransition;
  transitionFrames: number;
  startFrame: number;
  endFrame: number;
  headline: string;
  evidenceText: string[];
  evidenceIds: string[];
  palette: {
    background: string;
    primary: string;
    accent: string;
    text: string;
  };
  layout: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  externalMediaRequired: false;
};

export type DocumentaryGraphicsPlan = {
  season: number;
  revision: number;
  scriptFingerprint: string;
  fingerprint: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  cues: DocumentaryGraphicCue[];
  status: "planned";
  graphicsRendered: false;
  graphicsVerified: false;
  mediaRightsVerified: false;
  readyForExecution: false;
};

const ANIMATIONS: Record<
  VideoGraphic,
  DocumentaryAnimation
> = {
  "title-reveal": "title-rise",
  "standings-board": "standings-slide",
  scoreboard: "score-reveal",
  "head-to-head": "rivalry-reveal",
  "playoff-bracket": "bracket-reveal",
  "championship-banner": "banner-raise",
  "award-reveal": "award-reveal",
  "closing-logo": "logo-fade",
};

const TRANSITIONS: Record<
  VideoGraphic,
  DocumentaryTransition
> = {
  "title-reveal": "fade",
  "standings-board": "slide",
  scoreboard: "scoreboard-wipe",
  "head-to-head": "slide",
  "playoff-bracket": "slide",
  "championship-banner": "flash",
  "award-reveal": "flash",
  "closing-logo": "fade",
};

export function createGraphicsPlanFingerprint(
  plan: Omit<
    DocumentaryGraphicsPlan,
    "fingerprint"
  >
): string {
  return createDocumentaryFingerprint([
    "documentary-graphics-plan-v1",
    JSON.stringify(plan),
  ]);
}

export function buildDocumentaryGraphicsPlan(
  input: DocumentaryNarrationInput
) {
  const restrictions = {
    externalMediaRequests: 0,
    renderingRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    amountSpentCents: 0,
    readyForExecution: false,
  } as const;

  function blocked(issues: string[]) {
    return {
      status: "blocked" as const,
      issues,
      plan: null,
      ...restrictions,
    };
  }

  const narration =
    buildDocumentaryNarrationPlan(input);

  if (!narration.plan) {
    return blocked(narration.issues);
  }

  const script = input.script;

  const evidence = new Map(
    input.brief.evidence.map(
      story => [story.id, story]
    )
  );

  const cues: DocumentaryGraphicCue[] = [];

  for (const scene of script.scenes) {
    const animation = ANIMATIONS[scene.graphic];
    const transition = TRANSITIONS[scene.graphic];

    if (!animation || !transition) {
      return blocked([
        `Unsupported graphic: ${scene.graphic}`,
      ]);
    }

    if (
      scene.headline.length >
      DOCUMENTARY_GRAPHICS_POLICY
        .maximumHeadlineCharacters
    ) {
      return blocked([
        `Graphic headline exceeds the permitted length: ${scene.id}`,
      ]);
    }

    const evidenceText: string[] = [];

    for (const id of scene.evidenceIds) {
      const story = evidence.get(id);

      if (!story) {
        return blocked([
          `Missing graphic evidence: ${id}`,
        ]);
      }

      if (
        story.evidence.length >
        DOCUMENTARY_GRAPHICS_POLICY
          .maximumEvidenceCharacters
      ) {
        return blocked([
          `Graphic evidence exceeds the permitted length: ${id}`,
        ]);
      }

      evidenceText.push(story.evidence);
    }

    const championship =
      scene.kind === "championship";

    const transitionFrames = Math.min(
      DOCUMENTARY_GRAPHICS_POLICY
        .maximumTransitionFrames,

      Math.floor(
        (scene.endFrame - scene.startFrame) / 4
      )
    );

    cues.push({
      sceneId: scene.id,
      graphic: scene.graphic,
      animation,
      transition,
      transitionFrames,
      startFrame: scene.startFrame,
      endFrame: scene.endFrame,
      headline: scene.headline,
      evidenceText,
      evidenceIds: [...scene.evidenceIds],

      palette: {
        background:
          SEASON_VIDEO_CONFIG.brand.background,

        primary:
          SEASON_VIDEO_CONFIG.brand.primary,

        accent: championship
          ? SEASON_VIDEO_CONFIG.brand.gold
          : SEASON_VIDEO_CONFIG.brand.secondary,

        text:
          SEASON_VIDEO_CONFIG.brand.cream,
      },

      layout: {
        x: DOCUMENTARY_GRAPHICS_POLICY.safeMarginX,
        y: DOCUMENTARY_GRAPHICS_POLICY.safeMarginY,

        width:
          DOCUMENTARY_GRAPHICS_POLICY.width -
          DOCUMENTARY_GRAPHICS_POLICY.safeMarginX * 2,

        height:
          DOCUMENTARY_GRAPHICS_POLICY.height -
          DOCUMENTARY_GRAPHICS_POLICY.safeMarginY * 2,
      },

      externalMediaRequired: false,
    });
  }

  const identity: Omit<
    DocumentaryGraphicsPlan,
    "fingerprint"
  > = {
    season: script.season,
    revision: script.revision,
    scriptFingerprint: script.fingerprint,
    width: DOCUMENTARY_GRAPHICS_POLICY.width,
    height: DOCUMENTARY_GRAPHICS_POLICY.height,
    fps: DOCUMENTARY_GRAPHICS_POLICY.fps,
    totalFrames: script.totalFrames,
    cues,
    status: "planned",
    graphicsRendered: false,
    graphicsVerified: false,
    mediaRightsVerified: false,
    readyForExecution: false,
  };

  return {
    status: "planned" as const,
    issues: [],
    plan: {
      ...identity,
      fingerprint:
        createGraphicsPlanFingerprint(identity),
    },
    ...restrictions,
  };
}

export function validateGraphicsPlan(
  plan: DocumentaryGraphicsPlan,
  input: DocumentaryNarrationInput
): string[] {
  const expected =
    buildDocumentaryGraphicsPlan(input);

  if (!expected.plan) {
    return expected.issues;
  }

  if (
    JSON.stringify(plan) !==
    JSON.stringify(expected.plan)
  ) {
    return [
      "Graphics plan differs from the approved documentary script.",
    ];
  }

  return [];
}