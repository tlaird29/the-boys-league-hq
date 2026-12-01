import assert from "node:assert/strict";

import {
  createDocumentaryFingerprint,
  createDocumentarySourceFingerprint,
  type DocumentaryHistoricalEvidence,
  type DocumentaryProductionInput,
} from "../lib/documentary-production";

import {
  generateDocumentaryDraft,
} from "../lib/documentary-script";

import {
  buildDocumentaryNarrationPlan,
  validateNarrationPlan,
  type DocumentaryNarrationInput,
} from "../lib/documentary-narration";

import {
  buildDocumentaryGraphicsPlan,
  validateGraphicsPlan,
} from "../lib/documentary-graphics";

import {
  buildDocumentaryComposition,
  validateDocumentaryComposition,
  inspectDocumentaryAudioReceipt,
  inspectDocumentaryGraphicsReceipt,
  simulateDocumentaryRenderHandoff,
  type DocumentaryAudioReceipt,
  type DocumentaryGraphicsReceipt,
} from "../lib/documentary-composition";

import type {
  Storyline,
} from "../lib/season-storylines";

let passed = 0;

function test(
  name: string,
  callback: () => void
) {
  callback();
  passed++;
  console.log(`PASS: ${name}`);
}

function hash(value: string) {
  return createDocumentaryFingerprint([
    "synthetic-media-test",
    value,
  ]);
}

const evidence: DocumentaryHistoricalEvidence = {
  season: 2026,
  archiveRevision: 1,
  archiveFingerprint: hash("archive"),
  fictional: false,
  seasonCompleted: true,
  historicalCoverageVerified: true,
  standingsVerified: true,
  playerCoverageVerified: true,
  sourceAccessAuthorized: true,
  retentionAuthorized: true,
  documentaryUseAuthorized: true,
  commissionerArchiveApproved: true,
};

const production: DocumentaryProductionInput = {
  season: 2026,
  now: new Date("2027-01-20T18:00:00Z"),
  evidence,
};

const storylines: Storyline[] = [
  {
    id: "championship",
    type: "championship",
    managerIds: ["a", "b"],
    weeks: [17],
    headline: "RAISE THE BANNER",
    evidence:
      "Alpha defeated Bravo 154.20 to 142.10 in the championship final.",
    importance: 100,
  },
  {
    id: "comeback",
    type: "comeback",
    managerIds: ["a"],
    weeks: [5, 14],
    headline: "AGAINST ALL ODDS",
    evidence:
      "Alpha started with one win and four losses before finishing the regular season with nine wins and five losses.",
    importance: 99,
  },
  {
    id: "collapse",
    type: "collapse",
    managerIds: ["c"],
    weeks: [4, 14],
    headline: "THE FALL",
    evidence:
      "Charlie started with four consecutive victories but finished outside the championship bracket.",
    importance: 88,
  },
  {
    id: "upset",
    type: "playoff-upset",
    managerIds: ["a", "d"],
    weeks: [15],
    headline: "BRACKET BUSTERS",
    evidence:
      "Alpha eliminated Delta in the opening playoff round with a score of 145.20 to 130.10.",
    importance: 87,
  },
  {
    id: "explosion",
    type: "scoring-explosion",
    managerIds: ["b"],
    weeks: [8],
    headline: "ABSOLUTE CHAOS",
    evidence:
      "Bravo recorded the highest official weekly team score with 190.40 points in Week 8.",
    importance: 78,
  },
];

const draft = generateDocumentaryDraft({
  production,

  storylineSourceFingerprint:
    createDocumentarySourceFingerprint(evidence),

  storylineEvidenceVerified: true,
  storylines,
});

assert.ok(
  draft.script,
  draft.issues.join("; ")
);

assert.ok(draft.brief);

const input: DocumentaryNarrationInput = {
  production,
  script: draft.script,
  brief: draft.brief,

  approval: {
    commissionerApproved: true,
    artifactFingerprint: draft.script.fingerprint,
  },

  voice: {
    id: "synthetic-original-announcer",
    name: "Original Sports Announcer",
    style: "original-sports-announcer",
    language: "en-US",
    originalVoice: true,
    usageAuthorized: true,
  },

  pronunciations: [
    {
      name: "Alpha",
      pronunciation: "AL-fuh",
    },
  ],
};

function requireMedia(
  value: DocumentaryNarrationInput = input
) {
  const result =
    buildDocumentaryComposition(value);

  assert.equal(
    result.status,
    "planned",
    result.issues.join("; ")
  );

  assert.ok(result.composition);
  assert.ok(result.narration);
  assert.ok(result.graphics);

  assert.equal(result.amountSpentCents, 0);
  assert.equal(result.narrationRequests, 0);
  assert.equal(result.renderingRequests, 0);
  assert.equal(result.databaseWrites, 0);
  assert.equal(result.storageWrites, 0);

  return {
    composition: result.composition,
    narration: result.narration,
    graphics: result.graphics,
  };
}

function receipts() {
  const media = requireMedia();

  const audioReceipt: DocumentaryAudioReceipt = {
    planFingerprint: media.narration.fingerprint,
    originalVoiceVerified: true,
    usageRightsVerified: true,

    measurements: media.narration.cues.map(
      cue => ({
        sceneId: cue.sceneId,

        contentFingerprint:
          hash(`audio:${cue.sceneId}`),

        speechDurationMs:
          cue.speechBudgetMs,

        sampleRate: media.narration.sampleRate,
        channels: media.narration.channels,
      })
    ),
  };

  const graphicsReceipt: DocumentaryGraphicsReceipt = {
    planFingerprint: media.graphics.fingerprint,
    graphicsVerified: true,
    mediaRightsVerified: true,

    measurements: media.graphics.cues.map(
      cue => ({
        sceneId: cue.sceneId,

        contentFingerprint:
          hash(`graphics:${cue.sceneId}`),

        width: media.graphics.width,
        height: media.graphics.height,
        fps: media.graphics.fps,

        frameCount:
          cue.endFrame - cue.startFrame,
      })
    ),
  };

  return {
    ...media,
    audioReceipt,
    graphicsReceipt,
  };
}

console.log("THE BOYS LEAGUE HQ");
console.log("Combined Documentary Media Tests");

test("Approved script permits narration planning", () => {
  assert.equal(
    buildDocumentaryNarrationPlan(input).status,
    "planned"
  );
});

test("Unapproved script blocks narration", () => {
  assert.equal(
    buildDocumentaryNarrationPlan({
      ...input,

      approval: {
        ...input.approval,
        commissionerApproved: false,
      },
    }).status,
    "blocked"
  );
});

test("Outdated script approval is rejected", () => {
  assert.equal(
    buildDocumentaryNarrationPlan({
      ...input,

      approval: {
        commissionerApproved: true,
        artifactFingerprint: hash("old-script"),
      },
    }).status,
    "blocked"
  );
});

test("Missing historical evidence blocks media planning", () => {
  assert.equal(
    buildDocumentaryComposition({
      ...input,

      production: {
        ...production,
        evidence: null,
      },
    }).status,
    "blocked"
  );
});

test("Unauthorized narration voice is rejected", () => {
  assert.equal(
    buildDocumentaryNarrationPlan({
      ...input,

      voice: {
        ...input.voice,
        usageAuthorized: false,
      },
    }).status,
    "blocked"
  );
});

test("Non-original narration voice is rejected", () => {
  assert.equal(
    buildDocumentaryNarrationPlan({
      ...input,

      voice: {
        ...input.voice,
        originalVoice: false,
      },
    }).status,
    "blocked"
  );
});

test("Duplicate pronunciations are rejected", () => {
  assert.equal(
    buildDocumentaryNarrationPlan({
      ...input,

      pronunciations: [
        {
          name: "Alpha",
          pronunciation: "AL-fuh",
        },
        {
          name: "alpha",
          pronunciation: "Different",
        },
      ],
    }).status,
    "blocked"
  );
});

test("Relevant pronunciations are attached to cues", () => {
  const { narration } = requireMedia();

  assert.ok(
    narration.cues.some(
      cue =>
        cue.pronunciations.some(
          item => item.name === "Alpha"
        )
    )
  );
});

test("Narration preserves approved script text", () => {
  const { narration } = requireMedia();

  assert.equal(
    narration.cues.map(
      cue => cue.text
    ).join("\n\n"),

    input.script.narrationScript
  );
});

test("Narration covers exactly 120 seconds", () => {
  const { narration } = requireMedia();

  assert.equal(narration.durationMs, 120000);

  assert.equal(
    narration.cues.reduce(
      (sum, cue) => sum + cue.durationMs,
      0
    ),
    120000
  );
});

test("Narration respects pacing and pause budgets", () => {
  const { narration } = requireMedia();

  for (const cue of narration.cues) {
    assert.ok(
      cue.targetWordsPerMinute <= 180
    );

    assert.equal(
      cue.speechBudgetMs +
      cue.openingPauseMs +
      cue.closingPauseMs,

      cue.durationMs
    );
  }
});

test("Championship delivery has increased intensity", () => {
  const { narration } = requireMedia();

  const championship = narration.cues.find(
    cue => cue.kind === "championship"
  );

  assert.ok(championship);

  assert.equal(championship.intensity, 0.95);
});

test("Narration uses 48 kHz mono audio", () => {
  const { narration } = requireMedia();

  assert.equal(narration.sampleRate, 48000);
  assert.equal(narration.channels, 1);
  assert.equal(narration.audioFormat, "wav");
});

test("Narration plan is deterministic", () => {
  assert.deepEqual(
    requireMedia().narration,
    requireMedia().narration
  );
});

test("Voice configuration changes narration identity", () => {
  const first = requireMedia();

  const second = requireMedia({
    ...input,

    voice: {
      ...input.voice,
      id: "another-original-voice",
    },
  });

  assert.notEqual(
    first.narration.fingerprint,
    second.narration.fingerprint
  );
});

test("Pronunciation changes narration identity", () => {
  const first = requireMedia();

  const second = requireMedia({
    ...input,

    pronunciations: [
      {
        name: "Alpha",
        pronunciation: "AL-fa",
      },
    ],
  });

  assert.notEqual(
    first.narration.fingerprint,
    second.narration.fingerprint
  );
});

test("Modified narration plan is rejected", () => {
  const { narration } = requireMedia();

  const modified = structuredClone(narration);

  modified.cues[0].text += " Changed.";

  assert.ok(
    validateNarrationPlan(
      modified,
      input
    ).length > 0
  );
});

test("Unapproved script blocks graphics planning", () => {
  assert.equal(
    buildDocumentaryGraphicsPlan({
      ...input,

      approval: {
        ...input.approval,
        commissionerApproved: false,
      },
    }).status,
    "blocked"
  );
});

test("Graphics match every script scene", () => {
  const { graphics } = requireMedia();

  assert.equal(
    graphics.cues.length,
    input.script.scenes.length
  );

  for (const cue of graphics.cues) {
    const scene = input.script.scenes.find(
      item => item.id === cue.sceneId
    );

    assert.ok(scene);

    assert.equal(cue.graphic, scene.graphic);

    assert.deepEqual(
      cue.evidenceIds,
      scene.evidenceIds
    );
  }
});

test("Graphics preserve historical evidence", () => {
  const { graphics } = requireMedia();

  for (const cue of graphics.cues) {
    for (const id of cue.evidenceIds) {
      const story = input.brief.evidence.find(
        item => item.id === id
      );

      assert.ok(story);

      assert.ok(
        cue.evidenceText.includes(story.evidence)
      );
    }
  }
});

test("Championship uses animated gold banner", () => {
  const { graphics } = requireMedia();

  const banner = graphics.cues.find(
    cue =>
      cue.graphic === "championship-banner"
  );

  assert.ok(banner);

  assert.equal(
    banner.animation,
    "banner-raise"
  );

  assert.equal(
    banner.palette.accent,
    "#c9a64b"
  );
});

test("Graphics remain inside the safe display area", () => {
  const { graphics } = requireMedia();

  for (const cue of graphics.cues) {
    assert.ok(cue.layout.x >= 96);
    assert.ok(cue.layout.y >= 54);

    assert.ok(
      cue.layout.x + cue.layout.width <=
      graphics.width - 96
    );

    assert.ok(
      cue.layout.y + cue.layout.height <=
      graphics.height - 54
    );
  }
});

test("Transitions remain inside scene boundaries", () => {
  const { graphics } = requireMedia();

  for (const cue of graphics.cues) {
    assert.ok(cue.transitionFrames <= 18);

    assert.ok(
      cue.transitionFrames <
      cue.endFrame - cue.startFrame
    );
  }
});

test("Graphics require no external media downloads", () => {
  const { graphics } = requireMedia();

  assert.ok(
    graphics.cues.every(
      cue => cue.externalMediaRequired === false
    )
  );
});

test("Modified graphics plan is rejected", () => {
  const { graphics } = requireMedia();

  const modified = structuredClone(graphics);

  modified.cues[0].headline = "Changed title";

  assert.ok(
    validateGraphicsPlan(
      modified,
      input
    ).length > 0
  );
});

test("Composition uses 1080p at 30 frames per second", () => {
  const { composition } = requireMedia();

  assert.equal(composition.width, 1920);
  assert.equal(composition.height, 1080);
  assert.equal(composition.fps, 30);
});

test("Composition uses MP4 with H264 and AAC", () => {
  const { composition } = requireMedia();

  assert.equal(composition.format, "mp4");
  assert.equal(composition.videoCodec, "h264");
  assert.equal(composition.audioCodec, "aac");
});

test("Composition totals exactly 3600 frames", () => {
  const { composition } = requireMedia();

  assert.equal(composition.totalFrames, 3600);
  assert.equal(composition.durationSeconds, 120);

  assert.equal(
    composition.scenes.reduce(
      (sum, scene) =>
        sum + scene.durationFrames,
      0
    ),
    3600
  );
});

test("Audio and graphics are synchronized", () => {
  const { composition } = requireMedia();

  let cursor = 0;

  for (const scene of composition.scenes) {
    assert.equal(scene.startFrame, cursor);

    assert.equal(
      scene.graphics.startFrame,
      scene.startFrame
    );

    assert.equal(
      scene.graphics.endFrame,
      scene.endFrame
    );

    assert.equal(
      scene.narration.startMs * 30 / 1000,
      scene.startFrame
    );

    assert.equal(
      scene.narration.endMs * 30 / 1000,
      scene.endFrame
    );

    cursor = scene.endFrame;
  }

  assert.equal(cursor, 3600);
});

test("Composition output filename includes revision", () => {
  const { composition } = requireMedia();

  assert.equal(
    composition.outputFilename,
    "the-boys-2026-documentary-r1.mp4"
  );
});

test("Composition identity changes with voice settings", () => {
  const first = requireMedia();

  const second = requireMedia({
    ...input,

    voice: {
      ...input.voice,
      id: "alternate-voice",
    },
  });

  assert.notEqual(
    first.composition.fingerprint,
    second.composition.fingerprint
  );
});

test("Modified composition timing is rejected", () => {
  const { composition } = requireMedia();

  const modified = structuredClone(composition);

  modified.scenes[1].startFrame--;

  assert.ok(
    validateDocumentaryComposition(
      modified,
      input
    ).length > 0
  );
});

test("Valid simulated audio measurements pass", () => {
  const data = receipts();

  assert.deepEqual(
    inspectDocumentaryAudioReceipt(
      data.narration,
      data.audioReceipt
    ),
    []
  );
});

test("Missing audio scene is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryAudioReceipt(
      data.narration,
      {
        ...data.audioReceipt,

        measurements:
          data.audioReceipt.measurements.slice(1),
      }
    ).length > 0
  );
});

test("Duplicate audio scene is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryAudioReceipt(
      data.narration,
      {
        ...data.audioReceipt,

        measurements: [
          ...data.audioReceipt.measurements,

          data.audioReceipt.measurements[0],
        ],
      }
    ).length > 0
  );
});

test("Audio exceeding scene duration is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryAudioReceipt(
      data.narration,
      {
        ...data.audioReceipt,

        measurements:
          data.audioReceipt.measurements.map(
            (item, index) =>
              index === 0
                ? {
                    ...item,
                    speechDurationMs: 999999,
                  }
                : item
          ),
      }
    ).length > 0
  );
});

test("Unrealistically short audio is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryAudioReceipt(
      data.narration,
      {
        ...data.audioReceipt,

        measurements:
          data.audioReceipt.measurements.map(
            (item, index) =>
              index === 0
                ? {
                    ...item,
                    speechDurationMs: 1,
                  }
                : item
          ),
      }
    ).length > 0
  );
});

test("Incorrect audio sample rate is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryAudioReceipt(
      data.narration,
      {
        ...data.audioReceipt,

        measurements:
          data.audioReceipt.measurements.map(
            item => ({
              ...item,
              sampleRate: 22050,
            })
          ),
      }
    ).length > 0
  );
});

test("Outdated audio receipt is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryAudioReceipt(
      data.narration,
      {
        ...data.audioReceipt,
        planFingerprint: hash("old-audio"),
      }
    ).length > 0
  );
});

test("Valid simulated graphics measurements pass", () => {
  const data = receipts();

  assert.deepEqual(
    inspectDocumentaryGraphicsReceipt(
      data.graphics,
      data.graphicsReceipt
    ),
    []
  );
});

test("Incorrect graphics resolution is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryGraphicsReceipt(
      data.graphics,
      {
        ...data.graphicsReceipt,

        measurements:
          data.graphicsReceipt.measurements.map(
            item => ({
              ...item,
              width: 1280,
            })
          ),
      }
    ).length > 0
  );
});

test("Incorrect graphics frame count is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryGraphicsReceipt(
      data.graphics,
      {
        ...data.graphicsReceipt,

        measurements:
          data.graphicsReceipt.measurements.map(
            item => ({
              ...item,
              frameCount: item.frameCount - 1,
            })
          ),
      }
    ).length > 0
  );
});

test("Unverified media rights are rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryGraphicsReceipt(
      data.graphics,
      {
        ...data.graphicsReceipt,
        mediaRightsVerified: false,
      }
    ).length > 0
  );
});

test("Invalid media content fingerprint is rejected", () => {
  const data = receipts();

  assert.ok(
    inspectDocumentaryGraphicsReceipt(
      data.graphics,
      {
        ...data.graphicsReceipt,

        measurements:
          data.graphicsReceipt.measurements.map(
            item => ({
              ...item,
              contentFingerprint: "invalid",
            })
          ),
      }
    ).length > 0
  );
});

test("Valid simulated assets reach rendering stage", () => {
  const data = receipts();

  const result =
    simulateDocumentaryRenderHandoff(
      input,
      data.narration,
      data.graphics,
      data.composition,
      data.audioReceipt,
      data.graphicsReceipt
    );

  assert.equal(
    result.status,
    "simulation-passed",
    result.issues.join("; ")
  );

  assert.equal(
    result.simulatedProductionStage,
    "video-rendering"
  );

  assert.ok(result.renderFingerprint);

  assert.equal(result.simulationOnly, true);
  assert.equal(result.actualMediaVerified, false);
  assert.equal(result.readyForRendering, false);
  assert.equal(result.readyForPublication, false);
});

test("Invalid media cannot reach simulated rendering", () => {
  const data = receipts();

  const result =
    simulateDocumentaryRenderHandoff(
      input,
      data.narration,
      data.graphics,
      data.composition,
      data.audioReceipt,
      {
        ...data.graphicsReceipt,
        mediaRightsVerified: false,
      }
    );

  assert.equal(result.status, "blocked");
  assert.equal(result.renderFingerprint, null);
});

test("Outdated composition cannot reach simulated rendering", () => {
  const data = receipts();

  const modified =
    structuredClone(data.composition);

  modified.title = "Outdated title";

  const result =
    simulateDocumentaryRenderHandoff(
      input,
      data.narration,
      data.graphics,
      modified,
      data.audioReceipt,
      data.graphicsReceipt
    );

  assert.equal(result.status, "blocked");
});

test("Media plans cannot activate production", () => {
  const data = requireMedia();

  assert.equal(data.narration.audioGenerated, false);
  assert.equal(data.narration.audioVerified, false);
  assert.equal(data.graphics.graphicsRendered, false);
  assert.equal(data.graphics.graphicsVerified, false);
  assert.equal(data.composition.videoRendered, false);
  assert.equal(data.composition.readyForRendering, false);
  assert.equal(data.composition.readyForPublication, false);
});

const example = requireMedia();

console.log("");
console.log("EXAMPLE DOCUMENTARY MEDIA TIMELINE");
console.log(`Title: ${example.composition.title}`);
console.log(`Duration: ${example.composition.durationSeconds} seconds`);
console.log(`Frames: ${example.composition.totalFrames}`);
console.log(`Resolution: ${example.composition.width}x${example.composition.height}`);
console.log(`FPS: ${example.composition.fps}`);

for (const scene of example.composition.scenes) {
  console.log(
    `${scene.startFrame / 30}s–` +
    `${scene.endFrame / 30}s | ` +
    `${scene.graphics.headline} | ` +
    `${scene.graphics.animation} | ` +
    `${scene.narration.targetWordsPerMinute} WPM`
  );
}

console.log("");
console.log(
  `SUCCESS: ${passed} documentary media tests passed.`
);

console.log("Actual audio generated: false");
console.log("Actual video rendered: false");
console.log("Production activation: false");
console.log("Narration requests: 0");
console.log("Rendering requests: 0");
console.log("Database writes: 0");
console.log("Storage writes: 0");
console.log("Production spending: $0.00");