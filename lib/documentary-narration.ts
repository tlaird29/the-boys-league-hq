import {
  createDocumentaryFingerprint,
  planDocumentaryProduction,
  type DocumentaryProductionInput,
  type DocumentaryApproval,
} from "./documentary-production";

import {
  validateDocumentaryScript,
  type DocumentaryScript,
  type DocumentaryEditorialBrief,
  type DocumentarySceneKind,
} from "./documentary-script";

export const DOCUMENTARY_NARRATION_POLICY = {
  version: "1.0.0",
  voiceStyle: "original-sports-announcer",
  language: "en-US",
  sampleRate: 48000,
  channels: 1,
  audioFormat: "wav",
  maximumWordsPerMinute: 180,
  minimumPauseMs: 250,
  maximumPronunciations: 100,
  requireApprovedScript: true,
  requireOriginalVoice: true,
  liveGenerationEnabled: false,
  authorizedBudgetCents: 0,
} as const;

export type DocumentaryPronunciation = {
  name: string;
  pronunciation: string;
};

export type DocumentaryVoiceProfile = {
  id: string;
  name: string;
  style: "original-sports-announcer";
  language: "en-US";
  originalVoice: boolean;
  usageAuthorized: boolean;
};

export type DocumentaryNarrationInput = {
  production: DocumentaryProductionInput;
  script: DocumentaryScript;
  brief: DocumentaryEditorialBrief;
  approval: DocumentaryApproval;
  voice: DocumentaryVoiceProfile;
  pronunciations?: readonly DocumentaryPronunciation[];
};

export type DocumentaryNarrationCue = {
  sceneId: string;
  text: string;
  kind: DocumentarySceneKind;
  startMs: number;
  endMs: number;
  durationMs: number;
  speechBudgetMs: number;
  openingPauseMs: number;
  closingPauseMs: number;
  words: number;
  targetWordsPerMinute: number;
  delivery: string;
  intensity: number;
  pronunciations: DocumentaryPronunciation[];
};

export type DocumentaryNarrationPlan = {
  season: number;
  revision: number;
  scriptFingerprint: string;
  fingerprint: string;
  voice: DocumentaryVoiceProfile;
  cues: DocumentaryNarrationCue[];
  durationMs: number;
  sampleRate: number;
  channels: number;
  audioFormat: "wav";
  status: "planned";
  audioGenerated: false;
  audioVerified: false;
  readyForExecution: false;
};

const DELIVERY: Record<
  DocumentarySceneKind,
  { instruction: string; intensity: number }
> = {
  opening: {
    instruction:
      "Confident sports-broadcast opening. Build anticipation with a deliberate introduction.",
    intensity: 0.78,
  },
  storyline: {
    instruction:
      "Conversational sports-radio delivery. Emphasize verified results and allow comedic punchlines to land naturally.",
    intensity: 0.68,
  },
  championship: {
    instruction:
      "Dramatic championship call. Build excitement toward the winning result without inventing crowd reactions or game events.",
    intensity: 0.95,
  },
  closing: {
    instruction:
      "Confident closing statement. Deliver ICE TF UP with energy and a clear finish.",
    intensity: 0.85,
  },
};

function validText(
  value: unknown,
  maximum: number
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maximum &&
    !/[\u0000-\u001f\u007f]/.test(value)
  );
}

function normalizePronunciations(
  values: readonly DocumentaryPronunciation[]
): DocumentaryPronunciation[] {
  const seen = new Set<string>();
  const result: DocumentaryPronunciation[] = [];

  if (
    values.length >
    DOCUMENTARY_NARRATION_POLICY.maximumPronunciations
  ) {
    throw new Error(
      "Too many pronunciation entries."
    );
  }

  for (const item of values) {
    if (
      !validText(item.name, 150) ||
      !validText(item.pronunciation, 150)
    ) {
      throw new Error(
        "Invalid pronunciation entry."
      );
    }

    const name = item.name.trim();
    const key = name.toLowerCase();

    if (seen.has(key)) {
      throw new Error(
        "Duplicate pronunciation entry."
      );
    }

    seen.add(key);

    result.push({
      name,
      pronunciation: item.pronunciation.trim(),
    });
  }

  return result.sort(
    (a, b) => a.name.localeCompare(b.name)
  );
}

export function createNarrationPlanFingerprint(
  plan: Omit<
    DocumentaryNarrationPlan,
    "fingerprint"
  >
): string {
  return createDocumentaryFingerprint([
    "documentary-narration-plan-v1",
    JSON.stringify(plan),
  ]);
}

export function buildDocumentaryNarrationPlan(
  input: DocumentaryNarrationInput
) {
  const restrictions = {
    narrationRequests: 0,
    aiRequests: 0,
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

  const scriptIssues =
    validateDocumentaryScript(
      input.script,
      input.brief
    );

  if (scriptIssues.length > 0) {
    return blocked(scriptIssues);
  }

  const production =
    planDocumentaryProduction({
      ...input.production,
      artifacts: {
        script: input.script.artifact,
        scriptApproval: input.approval,
      },
    });

  if (
    production.status !== "planned" ||
    production.stage !== "narration-production" ||
    production.revision !== input.script.revision ||
    production.sourceFingerprint !==
      input.script.sourceFingerprint
  ) {
    return blocked([
      "The current documentary script must be approved before narration planning.",
      ...production.blockers,
    ]);
  }

  const voice = input.voice;

  if (
    !validText(voice.id, 150) ||
    !validText(voice.name, 150) ||
    voice.style !== "original-sports-announcer" ||
    voice.language !== "en-US" ||
    voice.originalVoice !== true ||
    voice.usageAuthorized !== true
  ) {
    return blocked([
      "An authorized original narration voice is required.",
    ]);
  }

  let pronunciations: DocumentaryPronunciation[];

  try {
    pronunciations = normalizePronunciations(
      input.pronunciations ?? []
    );
  } catch (error) {
    return blocked([
      error instanceof Error
        ? error.message
        : "Invalid pronunciation configuration.",
    ]);
  }

  const cues: DocumentaryNarrationCue[] = [];

  for (const scene of input.script.scenes) {
    const durationMs =
      scene.durationSeconds * 1000;

    const openingPauseMs = 250;
    const closingPauseMs = 250;

    const speechBudgetMs =
      durationMs -
      openingPauseMs -
      closingPauseMs;

    const targetWordsPerMinute =
      Math.ceil(
        scene.wordCount * 60000 /
        speechBudgetMs
      );

    if (
      speechBudgetMs <= 0 ||
      targetWordsPerMinute >
        DOCUMENTARY_NARRATION_POLICY
          .maximumWordsPerMinute
    ) {
      return blocked([
        `Narration cannot fit scene ${scene.id} with the required pauses.`,
      ]);
    }

    const delivery = DELIVERY[scene.kind];

    cues.push({
      sceneId: scene.id,
      text: scene.narration,
      kind: scene.kind,
      startMs: scene.startSeconds * 1000,
      endMs: scene.endSeconds * 1000,
      durationMs,
      speechBudgetMs,
      openingPauseMs,
      closingPauseMs,
      words: scene.wordCount,
      targetWordsPerMinute,
      delivery: delivery.instruction,
      intensity: delivery.intensity,

      pronunciations: pronunciations.filter(
        item =>
          scene.narration
            .toLowerCase()
            .includes(item.name.toLowerCase())
      ),
    });
  }

  const identity: Omit<
    DocumentaryNarrationPlan,
    "fingerprint"
  > = {
    season: input.script.season,
    revision: input.script.revision,
    scriptFingerprint: input.script.fingerprint,

    voice: {
      id: voice.id.trim(),
      name: voice.name.trim(),
      style: voice.style,
      language: voice.language,
      originalVoice: voice.originalVoice,
      usageAuthorized: voice.usageAuthorized,
    },

    cues,
    durationMs:
      input.script.durationSeconds * 1000,

    sampleRate:
      DOCUMENTARY_NARRATION_POLICY.sampleRate,

    channels:
      DOCUMENTARY_NARRATION_POLICY.channels,

    audioFormat: "wav",
    status: "planned",
    audioGenerated: false,
    audioVerified: false,
    readyForExecution: false,
  };

  return {
    status: "planned" as const,
    issues: [],
    plan: {
      ...identity,
      fingerprint:
        createNarrationPlanFingerprint(identity),
    },
    ...restrictions,
  };
}

export function validateNarrationPlan(
  plan: DocumentaryNarrationPlan,
  input: DocumentaryNarrationInput
): string[] {
  const expected =
    buildDocumentaryNarrationPlan(input);

  if (!expected.plan) {
    return expected.issues;
  }

  if (
    JSON.stringify(plan) !==
    JSON.stringify(expected.plan)
  ) {
    return [
      "Narration plan differs from the current approved script or voice configuration.",
    ];
  }

  return [];
}