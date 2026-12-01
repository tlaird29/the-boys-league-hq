import {
  DOCUMENTARY_PRODUCTION_POLICY,
  createDocumentaryFingerprint,
  isDocumentaryFingerprint,
  planDocumentaryProduction,
  type DocumentaryProductionInput,
  type DocumentaryArtifact,
} from "./documentary-production";

import type {
  Storyline,
  StorylineType,
} from "./season-storylines";

import {
  SEASON_VIDEO_CONFIG,
  type VideoGraphic,
} from "./season-video-types";

export const DOCUMENTARY_SCRIPT_POLICY = {
  version: "1.0.0",

  minimumWords:
    DOCUMENTARY_PRODUCTION_POLICY
      .minimumNarrationWords,

  maximumWords:
    DOCUMENTARY_PRODUCTION_POLICY
      .maximumNarrationWords,

  minimumScenes:
    DOCUMENTARY_PRODUCTION_POLICY
      .minimumScenes,

  maximumScenes:
    DOCUMENTARY_PRODUCTION_POLICY
      .maximumScenes,

  durationSeconds:
    SEASON_VIDEO_CONFIG.durationSeconds,

  fps: SEASON_VIDEO_CONFIG.fps,

  maximumStorylines: 6,

  minimumSceneSeconds: 5,

  maximumSceneWordsPerMinute: 180,

  requireChampionship: true,
  requireEvidenceReferences: true,
  requireCommissionerReview: true,

  liveGenerationEnabled: false,
  automaticApprovalEnabled: false,
  automaticPublicationEnabled: false,
} as const;

export type DocumentaryRelationship = {
  firstManagerId: string;
  secondManagerId: string;

  relationship:
    | "brothers"
    | "cousins"
    | "roommates"
    | "rivals";
};

export type DocumentaryEditorialInput = {
  production: DocumentaryProductionInput;

  storylineSourceFingerprint: string;

  storylineEvidenceVerified: boolean;

  storylines: readonly Storyline[];

  relationships?:
    readonly DocumentaryRelationship[];
};

export type DocumentarySceneKind =
  | "opening"
  | "storyline"
  | "championship"
  | "closing";

export type DocumentaryScriptScene = {
  id: string;

  kind: DocumentarySceneKind;

  headline: string;

  narration: string;

  evidenceIds: string[];

  graphic: VideoGraphic;

  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;

  startFrame: number;
  endFrame: number;

  wordCount: number;
};

export type DocumentaryScript = {
  season: number;

  revision: number;

  title: string;

  centralStorylineId: string;

  sourceFingerprint: string;

  editorialFingerprint: string;

  fingerprint: string;

  narrationScript: string;

  narrationWordCount: number;

  durationSeconds: number;

  totalFrames: number;

  scenes: DocumentaryScriptScene[];

  artifact: DocumentaryArtifact;

  status: "draft";

  commissionerReviewRequired: true;

  readyForNarration: false;

  readyForPublication: false;
};

const THEMES: Record<StorylineType, string> = {
  championship: "THE FINAL CHAPTER",

  comeback: "AGAINST ALL ODDS",

  dominance: "THE REIGN OF TERROR",

  collapse: "THE FALL",

  "winning-streak": "UNSTOPPABLE",

  "losing-streak": "THE LONG SEASON",

  "scoring-explosion": "ABSOLUTE CHAOS",

  blowout: "NO MERCY",

  "nail-biter": "DOWN TO THE WIRE",

  "playoff-upset": "BRACKET BUSTERS",
};

const GRAPHICS: Record<StorylineType, VideoGraphic> = {
  championship: "championship-banner",

  comeback: "standings-board",

  dominance: "standings-board",

  collapse: "standings-board",

  "winning-streak": "standings-board",

  "losing-streak": "standings-board",

  "scoring-explosion": "scoreboard",

  blowout: "scoreboard",

  "nail-biter": "scoreboard",

  "playoff-upset": "playoff-bracket",
};

const COMMENTARY: Record<
  StorylineType,
  readonly string[]
> = {
  championship: [
    "The trophy does not care about excuses. It belongs to the team that finished the job.",
    "Put the banner in the rafters. The rest of the league can spend the offseason arguing about what might have been.",
  ],

  comeback: [
    "That is why the standings are written in pencil until the season is finished.",
    "The obituary can go straight into the recycling bin. There is a reason nobody should celebrate a funeral before the final whistle.",
  ],

  dominance: [
    "There is a difference between competing for the throne and making everybody else look like they are waiting in line.",
    "At some point the rest of the league has to stop calling it luck and start checking the scoreboard.",
  ],

  collapse: [
    "The championship parade should probably remain a draft until somebody actually wins the championship.",
    "Fantasy football has a wonderful way of turning confidence into an expensive lesson in humility.",
  ],

  "winning-streak": [
    "That is the sort of momentum every manager wants and every opponent would rather avoid.",
    "The schedule starts looking a little less friendly when the same team keeps collecting the victories.",
  ],

  "losing-streak": [
    "There are rough stretches, and then there are stretches that deserve their own emergency meeting.",
    "The standings are not known for offering emotional support. Unfortunately, neither is the group chat.",
  ],

  "scoring-explosion": [
    "That is not the kind of scoreboard an opponent wants to open twice.",
    "Some performances deserve a standing ovation. The opposing manager is welcome to remain seated.",
  ],

  blowout: [
    "Some matchups deserve a highlight reel. Others deserve a very generous commercial break.",
    "There is no mercy rule for fantasy football pride. The scoreboard remains available for everybody to inspect.",
  ],

  "nail-biter": [
    "That margin is the difference between a victory speech and an offseason full of hypothetical lineup decisions.",
    "A matchup like that is a reminder that every fraction of a point has the potential to become league history.",
  ],

  "playoff-upset": [
    "The bracket is not a popularity contest. Nobody gets to advance simply because the regular season looked impressive.",
    "The playoffs are where expectations meet the scoreboard, and the scoreboard gets the final vote.",
  ],
};

const OPENINGS = [
  "Welcome to The Boys League HQ. Tonight we reopen the season archives, revisit the biggest moments, and put the final results back under the spotlight.",
  "The scoreboard is closed, the championship is decided, and the receipts are ready. Welcome to another chapter in the history of The Boys League HQ.",
  "Forget the preseason predictions for a moment. This is the season as the scoreboard remembers it. Welcome to The Boys League HQ and another trip through the archives.",
] as const;

const CLOSINGS = [
  "The season is over, but the league history remains. Keep the receipts, respect the scoreboard, and get ready for the next chapter. ICE TF UP!",
  "That closes another chapter of The Boys League HQ. The banner stays, the arguments can wait, and the next season will write its own story. ICE TF UP!",
  "The final results are in the books. The trophy has a home, and the next chapter belongs to whoever earns it. Until next season, boys. ICE TF UP!",
] as const;

const EXTRA_COMMENTARY = [
  "The beauty of this game is that confidence means absolutely nothing once the actual points start counting.",
  "Every season offers a fresh opportunity to discover exactly how little the preseason predictions are worth.",
  "A fantasy football scoreboard can turn a perfectly ordinary weekend into a full scale investigation.",
  "There is always another argument to make, but the official results are the ones that belong in the record book.",
  "The next matchup never cares how impressive the previous victory looked on paper.",
  "This is the part of the story where the numbers do a much better job of talking than the excuses.",
  "The record book is a particularly unforgiving place to search for sympathy.",
  "Nobody gets bonus points for explaining how a different lineup might have changed the result.",
  "A championship is earned through the results, not through the quality of the victory speech.",
  "That is the beauty of keeping the receipts. The scoreboard never needs to remember its own version of events.",
] as const;

function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function countDocumentaryWords(
  value: string
): number {
  const clean = cleanText(value);

  return clean
    ? clean.split(/\s+/).length
    : 0;
}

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

function compareStories(
  a: Storyline,
  b: Storyline
): number {
  return (
    b.importance - a.importance ||
    a.id.localeCompare(b.id)
  );
}

function variantIndex(
  seed: string,
  count: number
): number {
  const hash =
    createDocumentaryFingerprint([seed]);

  return (
    Number.parseInt(
      hash.slice(0, 8),
      16
    ) % count
  );
}

function copyStory(
  story: Storyline
): Storyline {
  return {
    id: story.id,
    type: story.type,

    managerIds:
      [...story.managerIds].sort(),

    weeks:
      [...story.weeks].sort(
        (a, b) => a - b
      ),

    headline: cleanText(story.headline),

    evidence: cleanText(story.evidence),

    importance: story.importance,
  };
}

export function validateDocumentaryStorylines(
  season: number,

  stories: readonly Storyline[]
): string[] {
  const issues: string[] = [];

  const seen = new Set<string>();

  let championships = 0;

  const maximumWeek =
    season === 2020 ? 17 : 18;

  if (
    !Array.isArray(stories) ||
    stories.length < 3 ||
    stories.length > 500
  ) {
    return [
      "Between 3 and 500 storyline records are required.",
    ];
  }

  for (const story of stories) {
    if (!story || typeof story !== "object") {
      issues.push(
        "Invalid storyline record."
      );

      continue;
    }

    if (
      !validText(story.id, 200) ||
      seen.has(story.id)
    ) {
      issues.push(
        "Invalid or duplicate storyline identity."
      );
    }

    seen.add(story.id);

    if (
      !Object.prototype.hasOwnProperty.call(
        THEMES,
        story.type
      )
    ) {
      issues.push(
        `Unknown storyline type: ${story.id}`
      );
    }

    if (
      !validText(story.headline, 200) ||

      !validText(story.evidence, 1200) ||

      countDocumentaryWords(
        story.evidence
      ) > 70
    ) {
      issues.push(
        `Invalid storyline text: ${story.id}`
      );
    }

    if (
      !Number.isFinite(story.importance) ||

      story.importance < 0 ||

      story.importance > 100
    ) {
      issues.push(
        `Invalid storyline importance: ${story.id}`
      );
    }

    if (
      !Array.isArray(story.managerIds) ||

      story.managerIds.length === 0 ||

      story.managerIds.some(
        id => !validText(id, 200)
      ) ||

      new Set(story.managerIds).size !==
        story.managerIds.length
    ) {
      issues.push(
        `Invalid storyline managers: ${story.id}`
      );
    }

    if (
      !Array.isArray(story.weeks) ||

      story.weeks.length === 0 ||

      story.weeks.some(
        week =>
          !Number.isInteger(week) ||
          week < 1 ||
          week > maximumWeek
      )
    ) {
      issues.push(
        `Invalid storyline weeks: ${story.id}`
      );
    }

    if (story.type === "championship") {
      championships++;

      if (
        story.managerIds.length !== 2 ||

        story.weeks.length !== 1
      ) {
        issues.push(
          "Championship must identify two managers and one final week."
        );
      }
    }
  }

  if (championships !== 1) {
    issues.push(
      "Exactly one championship storyline is required."
    );
  }

  return issues;
}

export function selectDocumentaryStorylines(
  stories: readonly Storyline[]
): Storyline[] {
  const ranked =
    stories.map(copyStory).sort(compareStories);

  const championship =
    ranked.find(
      story => story.type === "championship"
    );

  if (!championship) {
    return [];
  }

  const candidates =
    ranked.filter(
      story => story.type !== "championship"
    );

  const selected: Storyline[] = [];

  const usedTypes =
    new Set<StorylineType>();

  for (const story of candidates) {
    if (selected.length >= 4) {
      break;
    }

    if (usedTypes.has(story.type)) {
      continue;
    }

    selected.push(story);

    usedTypes.add(story.type);
  }

  if (selected.length < 2) {
    for (const story of candidates) {
      if (selected.length >= 2) {
        break;
      }

      if (
        !selected.some(
          item => item.id === story.id
        )
      ) {
        selected.push(story);
      }
    }
  }

  return [
    ...selected,
    championship,
  ];
}

function relationshipKey(
  item: DocumentaryRelationship
): string {
  return JSON.stringify([
    ...[
      item.firstManagerId,
      item.secondManagerId,
    ].sort(),

    item.relationship,
  ]);
}

function normalizeRelationships(
  relationships:
    readonly DocumentaryRelationship[]
): DocumentaryRelationship[] {
  const valid =
    relationships.filter(
      item =>
        validText(
          item.firstManagerId,
          200
        ) &&

        validText(
          item.secondManagerId,
          200
        ) &&

        item.firstManagerId !==
          item.secondManagerId &&

        [
          "brothers",
          "cousins",
          "roommates",
          "rivals",
        ].includes(item.relationship)
    );

  const unique =
    new Map<
      string,
      DocumentaryRelationship
    >();

  for (const item of valid) {
    const [first, second] = [
      item.firstManagerId,
      item.secondManagerId,
    ].sort();

    unique.set(
      relationshipKey(item),
      {
        firstManagerId: first,
        secondManagerId: second,
        relationship: item.relationship,
      }
    );
  }

  return [...unique.values()].sort(
    (a, b) =>
      relationshipKey(a).localeCompare(
        relationshipKey(b)
      )
  );
}

export function buildDocumentaryEditorialBrief(
  input: DocumentaryEditorialInput
) {
  const production =
    planDocumentaryProduction({
      ...input.production,
      artifacts: {},
    });

  const restrictions = {
    aiRequests: 0,
    yahooRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    amountSpentCents: 0,

    readyForNarration: false,
    readyForPublication: false,
  } as const;

  function failure(issues: string[]) {
    return {
      status: "blocked" as const,

      issues,

      brief: null,

      ...restrictions,
    };
  }

  if (
    production.status !== "planned" ||

    production.stage !==
      "script-generation" ||

    production.sourceFingerprint === null ||

    production.revision === null
  ) {
    return failure([
      "Documentary production is not eligible for script planning.",
      ...production.blockers,
    ]);
  }

  if (
    input.storylineEvidenceVerified !== true ||

    !isDocumentaryFingerprint(
      input.storylineSourceFingerprint
    ) ||

    input.storylineSourceFingerprint !==
      production.sourceFingerprint
  ) {
    return failure([
      "Storyline evidence must match the verified historical source.",
    ]);
  }

  const issues =
    validateDocumentaryStorylines(
      input.production.season,
      input.storylines
    );

  if (issues.length > 0) {
    return failure(issues);
  }

  const selected =
    selectDocumentaryStorylines(
      input.storylines
    );

  if (selected.length < 3) {
    return failure([
      "Insufficient distinct documentary storylines.",
    ]);
  }

  const central = selected[0];

  const championship =
    selected[selected.length - 1];

  const relationships =
    normalizeRelationships(
      input.relationships ?? []
    ).filter(
      item =>
        selected.some(
          story =>
            story.managerIds.includes(
              item.firstManagerId
            ) &&

            story.managerIds.includes(
              item.secondManagerId
            )
        )
    );

  const editorialFingerprint =
    createDocumentaryFingerprint([
      "documentary-editorial-v1",

      production.sourceFingerprint,

      String(production.revision),

      JSON.stringify(selected),

      JSON.stringify(relationships),
    ]);

  return {
    status: "prepared" as const,

    issues: [],

    brief: {
      season: input.production.season,

      revision: production.revision,

      sourceFingerprint:
        production.sourceFingerprint,

      editorialFingerprint,

      title:
        `${input.production.season}: ` +
        THEMES[central.type],

      centralStorylineId: central.id,

      championshipStorylineId:
        championship.id,

      evidence: selected,

      relationships,

      editorialInstructions: [
        "Write an original sports documentary.",

        "Use energetic sports-radio storytelling and playful league trash talk.",

        "Do not imitate a specific announcer or copy an existing broadcast.",

        "Use only the supplied evidence for factual claims.",

        "Do not invent injuries, lineup decisions, trades, quotes, or game timing.",

        "Treat manager relationships as optional editorial context, not statistical evidence.",

        "Preserve historical team identities.",

        "Build toward the championship.",

        "Use 260 to 290 spoken words.",

        "Use 5 to 10 scenes totaling 120 seconds.",

        "End with ICE TF UP!",
      ],

      generationEnabled: false,

      commissionerReviewRequired: true,
    },

    ...restrictions,
  };
}

type EditorialResult =
  ReturnType<
    typeof buildDocumentaryEditorialBrief
  >;

export type DocumentaryEditorialBrief =
  NonNullable<EditorialResult["brief"]>;

type UntimedScene = {
  id: string;

  kind: DocumentarySceneKind;

  headline: string;

  narration: string;

  evidenceIds: string[];

  graphic: VideoGraphic;
};

function relationshipCommentary(
  story: Storyline,

  relationships:
    readonly DocumentaryRelationship[]
): string {
  const match =
    relationships.find(
      item =>
        story.managerIds.includes(
          item.firstManagerId
        ) &&

        story.managerIds.includes(
          item.secondManagerId
        )
    );

  if (!match) {
    return "";
  }

  switch (match.relationship) {
    case "brothers":
      return "Brotherly love does not come with bonus fantasy points.";

    case "cousins":
      return "The family bragging rights can follow the scoreboard.";

    case "roommates":
      return "That scoreboard can make for an interesting conversation at home.";

    case "rivals":
      return "There is another receipt for the rivalry collection.";
  }
}

function ensureSentence(
  value: string
): string {
  const clean = cleanText(value);

  return /[.!?]$/.test(clean)
    ? clean
    : `${clean}.`;
}

function buildUntimedScenes(
  brief: DocumentaryEditorialBrief
): UntimedScene[] {
  const seed =
    brief.editorialFingerprint;

  const scenes: UntimedScene[] = [
    {
      id: "opening",

      kind: "opening",

      headline: brief.title,

      narration:
        OPENINGS[
          variantIndex(
            `${seed}:opening`,
            OPENINGS.length
          )
        ],

      evidenceIds: [],

      graphic: "title-reveal",
    },
  ];

  for (const story of brief.evidence) {
    const commentary =
      COMMENTARY[story.type];

    const selectedCommentary =
      commentary[
        variantIndex(
          `${seed}:${story.id}`,
          commentary.length
        )
      ];

    const relationship =
      relationshipCommentary(
        story,
        brief.relationships
      );

    scenes.push({
      id: `story:${story.id}`,

      kind:
        story.type === "championship"
          ? "championship"
          : "storyline",

      headline: story.headline,

      narration: cleanText(
        [
          ensureSentence(story.evidence),

          selectedCommentary,

          relationship,
        ].filter(Boolean).join(" ")
      ),

      evidenceIds: [story.id],

      graphic: GRAPHICS[story.type],
    });
  }

  scenes.push({
    id: "closing",

    kind: "closing",

    headline: "ICE TF UP!",

    narration:
      CLOSINGS[
        variantIndex(
          `${seed}:closing`,
          CLOSINGS.length
        )
      ],

    evidenceIds: [],

    graphic: "closing-logo",
  });

  return scenes;
}

function totalWords(
  scenes: readonly UntimedScene[]
): number {
  return scenes.reduce(
    (sum, scene) =>
      sum +
      countDocumentaryWords(
        scene.narration
      ),

    0
  );
}

function fitNarrationLength(
  scenes: UntimedScene[],

  brief: DocumentaryEditorialBrief
): boolean {
  const minimum =
    DOCUMENTARY_SCRIPT_POLICY.minimumWords;

  const maximum =
    DOCUMENTARY_SCRIPT_POLICY.maximumWords;

  if (totalWords(scenes) > maximum) {
    for (const scene of scenes) {
      if (
        scene.kind !== "storyline" &&
        scene.kind !== "championship"
      ) {
        continue;
      }

      const evidence =
        brief.evidence.find(
          story =>
            story.id ===
              scene.evidenceIds[0]
        );

      if (!evidence) {
        return false;
      }

      scene.narration =
        ensureSentence(evidence.evidence);

      if (totalWords(scenes) <= maximum) {
        break;
      }
    }
  }

  const middleScenes =
    scenes.filter(
      scene =>
        scene.kind === "storyline"
    );

  if (middleScenes.length === 0) {
    return false;
  }

  const offset =
    variantIndex(
      brief.editorialFingerprint,
      EXTRA_COMMENTARY.length
    );

  for (
    let index = 0;
    index < EXTRA_COMMENTARY.length;
    index++
  ) {
    if (totalWords(scenes) >= minimum) {
      break;
    }

    const addition =
      EXTRA_COMMENTARY[
        (offset + index) %
          EXTRA_COMMENTARY.length
      ];

    if (
      totalWords(scenes) +
        countDocumentaryWords(addition) >
          maximum
    ) {
      continue;
    }

    const target =
      middleScenes[
        index % middleScenes.length
      ];

    target.narration += ` ${addition}`;
  }

  const count = totalWords(scenes);

  return (
    count >= minimum &&
    count <= maximum
  );
}

function timeScenes(
  scenes: readonly UntimedScene[]
): DocumentaryScriptScene[] {
  const duration =
    DOCUMENTARY_SCRIPT_POLICY
      .durationSeconds;

  const fps =
    DOCUMENTARY_SCRIPT_POLICY.fps;

  const counts =
    scenes.map(
      scene =>
        countDocumentaryWords(
          scene.narration
        )
    );

  const minimums =
    counts.map(
      count =>
        Math.max(
          DOCUMENTARY_SCRIPT_POLICY
            .minimumSceneSeconds,

          Math.ceil(
            count * 60 /
              DOCUMENTARY_SCRIPT_POLICY
                .maximumSceneWordsPerMinute
          )
        )
    );

  const minimumTotal =
    minimums.reduce(
      (sum, value) => sum + value,
      0
    );

  if (minimumTotal > duration) {
    throw new Error(
      "Narration cannot fit within the documentary duration."
    );
  }

  const words =
    counts.reduce(
      (sum, value) => sum + value,
      0
    );

  const remaining =
    duration - minimumTotal;

  const allocations =
    counts.map(
      (count, index) => {
        const exact =
          remaining * count / words;

        return {
          index,

          seconds:
            minimums[index] +
            Math.floor(exact),

          fraction:
            exact - Math.floor(exact),
        };
      }
    );

  let unallocated =
    duration -
    allocations.reduce(
      (sum, item) =>
        sum + item.seconds,
      0
    );

  const ranked =
    [...allocations].sort(
      (a, b) =>
        b.fraction - a.fraction ||
        a.index - b.index
    );

  for (
    let index = 0;
    unallocated > 0;
    index++, unallocated--
  ) {
    ranked[
      index % ranked.length
    ].seconds++;
  }

  let cursor = 0;

  return scenes.map(
    (scene, index) => {
      const seconds =
        allocations[index].seconds;

      const start = cursor;

      cursor += seconds;

      return {
        ...scene,

        wordCount: counts[index],

        startSeconds: start,

        endSeconds: cursor,

        durationSeconds: seconds,

        startFrame: start * fps,

        endFrame: cursor * fps,
      };
    }
  );
}

function scriptFingerprint(
  script: Pick<
    DocumentaryScript,

    | "season"
    | "revision"
    | "title"
    | "centralStorylineId"
    | "sourceFingerprint"
    | "editorialFingerprint"
    | "scenes"
  >
): string {
  return createDocumentaryFingerprint([
    "documentary-script-v1",

    String(script.season),

    String(script.revision),

    script.title,

    script.centralStorylineId,

    script.sourceFingerprint,

    script.editorialFingerprint,

    JSON.stringify(
      script.scenes.map(
        scene => ({
          id: scene.id,

          kind: scene.kind,

          headline: scene.headline,

          narration: scene.narration,

          evidenceIds:
            scene.evidenceIds,

          graphic: scene.graphic,

          startSeconds:
            scene.startSeconds,

          endSeconds:
            scene.endSeconds,

          durationSeconds:
            scene.durationSeconds,

          startFrame:
            scene.startFrame,

          endFrame:
            scene.endFrame,

          wordCount:
            scene.wordCount,
        })
      )
    ),
  ]);
}

export function validateDocumentaryScript(
  script: DocumentaryScript,

  brief: DocumentaryEditorialBrief
): string[] {
  const issues: string[] = [];

  if (
    script.season !== brief.season ||

    script.revision !== brief.revision ||

    script.sourceFingerprint !==
      brief.sourceFingerprint ||

    script.editorialFingerprint !==
      brief.editorialFingerprint ||

    script.centralStorylineId !==
      brief.centralStorylineId
  ) {
    issues.push(
      "Script does not match its editorial brief."
    );
  }

  if (
    !validText(script.title, 200) ||

    script.status !== "draft" ||

    script.commissionerReviewRequired !==
      true ||

    script.readyForNarration !== false ||

    script.readyForPublication !== false
  ) {
    issues.push(
      "Invalid script status or review requirements."
    );
  }

  if (
    script.scenes.length <
      DOCUMENTARY_SCRIPT_POLICY
        .minimumScenes ||

    script.scenes.length >
      DOCUMENTARY_SCRIPT_POLICY
        .maximumScenes
  ) {
    issues.push(
      "Invalid documentary scene count."
    );
  }

  const evidence =
    new Map(
      brief.evidence.map(
        story => [story.id, story]
      )
    );

  const usedEvidence =
    new Set<string>();

  const usedScenes =
    new Set<string>();

  let cursor = 0;

  let words = 0;

  let championshipCount = 0;

  for (const scene of script.scenes) {
    if (
      usedScenes.has(scene.id) ||

      !validText(scene.id, 250) ||

      !validText(scene.headline, 200) ||

      !validText(scene.narration, 3000)
    ) {
      issues.push(
        "Invalid or duplicate scene."
      );
    }

    usedScenes.add(scene.id);

    if (
      scene.startSeconds !== cursor ||

      !Number.isInteger(
        scene.durationSeconds
      ) ||

      scene.durationSeconds <
        DOCUMENTARY_SCRIPT_POLICY
          .minimumSceneSeconds ||

      scene.endSeconds !==
        cursor + scene.durationSeconds ||

      scene.startFrame !==
        scene.startSeconds *
          DOCUMENTARY_SCRIPT_POLICY.fps ||

      scene.endFrame !==
        scene.endSeconds *
          DOCUMENTARY_SCRIPT_POLICY.fps
    ) {
      issues.push(
        `Invalid scene timing: ${scene.id}`
      );
    }

    cursor = scene.endSeconds;

    const count =
      countDocumentaryWords(
        scene.narration
      );

    words += count;

    if (
      scene.wordCount !== count ||

      count * 60 /
        scene.durationSeconds >
          DOCUMENTARY_SCRIPT_POLICY
            .maximumSceneWordsPerMinute
    ) {
      issues.push(
        `Invalid narration pacing: ${scene.id}`
      );
    }

    if (
      scene.kind === "opening" ||
      scene.kind === "closing"
    ) {
      if (scene.evidenceIds.length !== 0) {
        issues.push(
          "Opening and closing scenes cannot carry statistical claims."
        );
      }

      const expectedGraphic =
        scene.kind === "opening"
          ? "title-reveal"
          : "closing-logo";

      if (scene.graphic !== expectedGraphic) {
        issues.push(
          "Invalid opening or closing graphic."
        );
      }

      continue;
    }

    if (
      scene.kind !== "storyline" &&
      scene.kind !== "championship"
    ) {
      issues.push(
        "Unknown scene kind."
      );

      continue;
    }

    if (scene.evidenceIds.length !== 1) {
      issues.push(
        "Every factual scene requires one evidence reference."
      );

      continue;
    }

    const id = scene.evidenceIds[0];

    const fact = evidence.get(id);

    if (!fact || usedEvidence.has(id)) {
      issues.push(
        `Unknown or repeated evidence: ${id}`
      );

      continue;
    }

    usedEvidence.add(id);

    if (
      !scene.narration.includes(
        ensureSentence(fact.evidence)
      )
    ) {
      issues.push(
        `Missing source fact: ${id}`
      );
    }

    if (
      scene.graphic !==
        GRAPHICS[fact.type]
    ) {
      issues.push(
        `Invalid evidence graphic: ${id}`
      );
    }

    if (scene.kind === "championship") {
      championshipCount++;

      if (
        id !==
          brief.championshipStorylineId ||

        fact.type !== "championship"
      ) {
        issues.push(
          "Championship evidence does not match."
        );
      }
    } else if (
      fact.type === "championship"
    ) {
      issues.push(
        "Championship requires its own scene."
      );
    }
  }

  if (
    script.scenes[0]?.kind !== "opening" ||

    script.scenes[
      script.scenes.length - 1
    ]?.kind !== "closing" ||

    script.scenes[
      script.scenes.length - 2
    ]?.kind !== "championship" ||

    script.scenes.filter(
      scene => scene.kind === "opening"
    ).length !== 1 ||

    script.scenes.filter(
      scene => scene.kind === "closing"
    ).length !== 1 ||

    championshipCount !== 1
  ) {
    issues.push(
      "Invalid opening, championship or closing sequence."
    );
  }

  if (
    !usedEvidence.has(
      brief.centralStorylineId
    ) ||

    usedEvidence.size !==
      brief.evidence.length
  ) {
    issues.push(
      "Selected storyline evidence is incomplete."
    );
  }

  if (
    cursor !==
      DOCUMENTARY_SCRIPT_POLICY
        .durationSeconds ||

    script.durationSeconds !== cursor ||

    script.totalFrames !==
      cursor *
        DOCUMENTARY_SCRIPT_POLICY.fps
  ) {
    issues.push(
      "Documentary must total exactly 120 seconds."
    );
  }

  if (
    words <
      DOCUMENTARY_SCRIPT_POLICY
        .minimumWords ||

    words >
      DOCUMENTARY_SCRIPT_POLICY
        .maximumWords ||

    script.narrationWordCount !== words
  ) {
    issues.push(
      "Narration must contain 260 to 290 words."
    );
  }

  const narration =
    script.scenes.map(
      scene => scene.narration
    ).join("\n\n");

  if (
    script.narrationScript !== narration ||

    !narration.endsWith("ICE TF UP!")
  ) {
    issues.push(
      "Narration text or closing is inconsistent."
    );
  }

  const fingerprint =
    scriptFingerprint(script);

  if (
    script.fingerprint !== fingerprint ||

    script.artifact.fingerprint !==
      fingerprint ||

    script.artifact.revision !==
      brief.revision ||

    script.artifact.sourceFingerprint !==
      brief.sourceFingerprint
  ) {
    issues.push(
      "Script artifact fingerprint does not match."
    );
  }

  return issues;
}

export function generateDocumentaryDraft(
  input: DocumentaryEditorialInput
) {
  const editorial =
    buildDocumentaryEditorialBrief(input);

  const restrictions = {
    aiRequests: 0,
    yahooRequests: 0,
    narrationRequests: 0,
    renderingRequests: 0,
    databaseWrites: 0,
    storageWrites: 0,
    amountSpentCents: 0,

    readyForNarration: false,
    readyForPublication: false,
  } as const;

  function failure(issues: string[]) {
    return {
      status: "blocked" as const,

      issues,

      brief: editorial.brief,

      script: null,

      ...restrictions,
    };
  }

  if (!editorial.brief) {
    return failure(editorial.issues);
  }

  const brief = editorial.brief;

  const untimed =
    buildUntimedScenes(brief);

  if (
    !fitNarrationLength(
      untimed,
      brief
    )
  ) {
    return failure([
      "Evidence cannot fit within the narration word budget without editorial revision.",
    ]);
  }

  let scenes: DocumentaryScriptScene[];

  try {
    scenes = timeScenes(untimed);
  } catch {
    return failure([
      "Narration cannot fit within the storyboard timing budget.",
    ]);
  }

  const identity = {
    season: brief.season,

    revision: brief.revision,

    title: brief.title,

    centralStorylineId:
      brief.centralStorylineId,

    sourceFingerprint:
      brief.sourceFingerprint,

    editorialFingerprint:
      brief.editorialFingerprint,

    scenes,
  };

  const fingerprint =
    scriptFingerprint(identity);

  const script: DocumentaryScript = {
    ...identity,

    fingerprint,

    narrationScript:
      scenes.map(
        scene => scene.narration
      ).join("\n\n"),

    narrationWordCount:
      scenes.reduce(
        (sum, scene) =>
          sum + scene.wordCount,
        0
      ),

    durationSeconds:
      DOCUMENTARY_SCRIPT_POLICY
        .durationSeconds,

    totalFrames:
      DOCUMENTARY_SCRIPT_POLICY
        .durationSeconds *
      DOCUMENTARY_SCRIPT_POLICY.fps,

    artifact: {
      revision: brief.revision,

      fingerprint,

      sourceFingerprint:
        brief.sourceFingerprint,
    },

    status: "draft",

    commissionerReviewRequired: true,

    readyForNarration: false,

    readyForPublication: false,
  };

  const issues =
    validateDocumentaryScript(
      script,
      brief
    );

  if (issues.length > 0) {
    return failure(issues);
  }

  return {
    status: "draft-generated" as const,

    issues: [],

    brief,

    script,

    ...restrictions,
  };
}