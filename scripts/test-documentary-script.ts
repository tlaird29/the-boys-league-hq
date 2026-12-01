import assert from "node:assert/strict";

import {
  createDocumentaryFingerprint,
  createDocumentarySourceFingerprint,
  planDocumentaryProduction,
  type DocumentaryHistoricalEvidence,
  type DocumentaryProductionInput,
} from "../lib/documentary-production";

import {
  DOCUMENTARY_SCRIPT_POLICY,
  countDocumentaryWords,
  validateDocumentaryStorylines,
  selectDocumentaryStorylines,
  buildDocumentaryEditorialBrief,
  generateDocumentaryDraft,
  validateDocumentaryScript,
  type DocumentaryEditorialInput,
} from "../lib/documentary-script";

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

function fingerprint(value: string) {
  return createDocumentaryFingerprint([
    "documentary-editorial-test",
    value,
  ]);
}

const evidence: DocumentaryHistoricalEvidence = {
  season: 2026,

  archiveRevision: 1,

  archiveFingerprint:
    fingerprint("fictional-archive"),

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

  now:
    new Date("2027-01-20T18:00:00Z"),

  evidence,
};

const sourceFingerprint =
  createDocumentarySourceFingerprint(
    evidence
  );

const storylines: Storyline[] = [
  {
    id: "championship",

    type: "championship",

    managerIds: [
      "manager-a",
      "manager-b",
    ],

    weeks: [17],

    headline: "RAISE THE BANNER",

    evidence:
      "Alpha defeated Bravo 154.20 to 142.10 in the championship final.",

    importance: 100,
  },

  {
    id: "comeback-a",

    type: "comeback",

    managerIds: ["manager-a"],

    weeks: [5, 14],

    headline: "AGAINST ALL ODDS",

    evidence:
      "Alpha started with one win and four losses before finishing the regular season with nine wins and five losses.",

    importance: 99,
  },

  {
    id: "collapse-c",

    type: "collapse",

    managerIds: ["manager-c"],

    weeks: [4, 14],

    headline: "THE FALL",

    evidence:
      "Charlie started with four consecutive victories but finished outside the championship bracket.",

    importance: 88,
  },

  {
    id: "upset-a",

    type: "playoff-upset",

    managerIds: [
      "manager-a",
      "manager-d",
    ],

    weeks: [15],

    headline: "BRACKET BUSTERS",

    evidence:
      "Alpha eliminated Delta in the opening playoff round with a score of 145.20 to 130.10.",

    importance: 87,
  },

  {
    id: "explosion-b",

    type: "scoring-explosion",

    managerIds: ["manager-b"],

    weeks: [8],

    headline: "ABSOLUTE CHAOS",

    evidence:
      "Bravo recorded the highest official weekly team score with 190.40 points in Week 8.",

    importance: 78,
  },

  {
    id: "blowout-d",

    type: "blowout",

    managerIds: [
      "manager-d",
      "manager-e",
    ],

    weeks: [7],

    headline: "NO MERCY",

    evidence:
      "Delta defeated Echo by 85.30 points in Week 7.",

    importance: 75,
  },

  {
    id: "close-b",

    type: "nail-biter",

    managerIds: [
      "manager-b",
      "manager-c",
    ],

    weeks: [10],

    headline: "DOWN TO THE WIRE",

    evidence:
      "Bravo defeated Charlie by 0.20 points in Week 10.",

    importance: 74,
  },
];

const base: DocumentaryEditorialInput = {
  production,

  storylineSourceFingerprint:
    sourceFingerprint,

  storylineEvidenceVerified: true,

  storylines,

  relationships: [
    {
      firstManagerId: "manager-a",

      secondManagerId: "manager-b",

      relationship: "brothers",
    },
  ],
};

function generate(
  overrides:
    Partial<DocumentaryEditorialInput> = {}
) {
  const result =
    generateDocumentaryDraft({
      ...base,
      ...overrides,
    });

  assert.equal(result.aiRequests, 0);
  assert.equal(result.yahooRequests, 0);
  assert.equal(result.narrationRequests, 0);
  assert.equal(result.renderingRequests, 0);
  assert.equal(result.databaseWrites, 0);
  assert.equal(result.storageWrites, 0);
  assert.equal(result.amountSpentCents, 0);

  assert.equal(
    result.readyForNarration,
    false
  );

  assert.equal(
    result.readyForPublication,
    false
  );

  return result;
}

function requireDraft() {
  const result = generate();

  assert.equal(
    result.status,
    "draft-generated",
    result.issues.join("; ")
  );

  assert.ok(result.script);

  assert.ok(result.brief);

  return {
    script: result.script,

    brief: result.brief,
  };
}

console.log("THE BOYS LEAGUE HQ");

console.log(
  "Documentary Editorial and Script Tests"
);

test(
  "Editorial policy preserves production restrictions",

  () => {
    assert.equal(
      DOCUMENTARY_SCRIPT_POLICY
        .liveGenerationEnabled,
      false
    );

    assert.equal(
      DOCUMENTARY_SCRIPT_POLICY
        .automaticApprovalEnabled,
      false
    );

    assert.equal(
      DOCUMENTARY_SCRIPT_POLICY
        .automaticPublicationEnabled,
      false
    );

    assert.equal(
      DOCUMENTARY_SCRIPT_POLICY
        .durationSeconds,
      120
    );
  }
);

test(
  "Word counting normalizes whitespace",

  () => {
    assert.equal(
      countDocumentaryWords(
        "  ICE   TF \n UP!  "
      ),
      3
    );

    assert.equal(
      countDocumentaryWords(" "),
      0
    );
  }
);

test(
  "Valid storyline evidence passes validation",

  () => {
    assert.deepEqual(
      validateDocumentaryStorylines(
        2026,
        storylines
      ),
      []
    );
  }
);

test(
  "Missing historical evidence blocks script generation",

  () => {
    assert.equal(
      generate({
        production: {
          ...production,
          evidence: null,
        },
      }).status,
      "blocked"
    );
  }
);

test(
  "Incomplete season blocks script generation",

  () => {
    assert.equal(
      generate({
        production: {
          ...production,

          evidence: {
            ...evidence,

            seasonCompleted: false,
          },
        },
      }).status,
      "blocked"
    );
  }
);

test(
  "Explicit fictional production evidence is rejected",

  () => {
    assert.equal(
      generate({
        production: {
          ...production,

          evidence: {
            ...evidence,

            fictional: true,
          },
        },
      }).status,
      "blocked"
    );
  }
);

test(
  "Unverified storyline evidence is rejected",

  () => {
    assert.equal(
      generate({
        storylineEvidenceVerified: false,
      }).status,
      "blocked"
    );
  }
);

test(
  "Mismatched historical source is rejected",

  () => {
    assert.equal(
      generate({
        storylineSourceFingerprint:
          fingerprint("wrong-source"),
      }).status,
      "blocked"
    );
  }
);

test(
  "Published documentary is protected from regeneration",

  () => {
    assert.equal(
      generate({
        production: {
          ...production,

          existingProductions: [
            {
              season: 2026,

              revision: 1,

              sourceFingerprint,

              status: "published",
            },
          ],
        },
      }).status,
      "blocked"
    );
  }
);

test(
  "Duplicate storyline identifiers are rejected",

  () => {
    assert.equal(
      generate({
        storylines: [
          ...storylines,
          storylines[1],
        ],
      }).status,
      "blocked"
    );
  }
);

test(
  "Missing championship evidence is rejected",

  () => {
    assert.equal(
      generate({
        storylines:
          storylines.filter(
            story =>
              story.type !==
                "championship"
          ),
      }).status,
      "blocked"
    );
  }
);

test(
  "Multiple championships are rejected",

  () => {
    assert.equal(
      generate({
        storylines: [
          ...storylines,

          {
            ...storylines[0],

            id: "second-championship",
          },
        ],
      }).status,
      "blocked"
    );
  }
);

test(
  "Invalid historical week is rejected",

  () => {
    assert.equal(
      generate({
        storylines:
          storylines.map(
            story =>
              story.id === "comeback-a"
                ? {
                    ...story,

                    weeks: [19],
                  }
                : story
          ),
      }).status,
      "blocked"
    );
  }
);

test(
  "2020 cannot contain Week 18 evidence",

  () => {
    const issues =
      validateDocumentaryStorylines(
        2020,

        storylines.map(
          story =>
            story.type === "championship"
              ? {
                  ...story,

                  weeks: [18],
                }
              : story
        )
      );

    assert.ok(issues.length > 0);
  }
);

test(
  "Invalid importance values are rejected",

  () => {
    assert.equal(
      generate({
        storylines:
          storylines.map(
            story =>
              story.id === "comeback-a"
                ? {
                    ...story,

                    importance: NaN,
                  }
                : story
          ),
      }).status,
      "blocked"
    );
  }
);

test(
  "Missing evidence text is rejected",

  () => {
    assert.equal(
      generate({
        storylines:
          storylines.map(
            story =>
              story.id === "comeback-a"
                ? {
                    ...story,

                    evidence: "",
                  }
                : story
          ),
      }).status,
      "blocked"
    );
  }
);

test(
  "Repeated manager identities are rejected",

  () => {
    assert.equal(
      generate({
        storylines:
          storylines.map(
            story =>
              story.type === "championship"
                ? {
                    ...story,

                    managerIds: [
                      "manager-a",
                      "manager-a",
                    ],
                  }
                : story
          ),
      }).status,
      "blocked"
    );
  }
);

test(
  "Central storyline is selected by importance",

  () => {
    const selected =
      selectDocumentaryStorylines(
        storylines
      );

    assert.equal(
      selected[0].id,
      "comeback-a"
    );

    assert.equal(
      selected[
        selected.length - 1
      ].type,
      "championship"
    );
  }
);

test(
  "Editorial selection avoids repetitive categories",

  () => {
    const selected =
      selectDocumentaryStorylines([
        ...storylines,

        {
          ...storylines[1],

          id: "second-comeback",

          importance: 98,
        },
      ]);

    assert.equal(
      selected.filter(
        story =>
          story.type === "comeback"
      ).length,
      1
    );
  }
);

test(
  "Editorial brief contains a unique central theme",

  () => {
    const result =
      buildDocumentaryEditorialBrief(base);

    assert.equal(
      result.status,
      "prepared"
    );

    assert.ok(result.brief);

    assert.equal(
      result.brief.title,
      "2026: AGAINST ALL ODDS"
    );

    assert.equal(
      result.brief.centralStorylineId,
      "comeback-a"
    );

    assert.equal(
      result.brief.generationEnabled,
      false
    );
  }
);

test(
  "Changing the central storyline changes the title",

  () => {
    const result =
      buildDocumentaryEditorialBrief({
        ...base,

        storylines:
          storylines.filter(
            story =>
              story.id !== "comeback-a"
          ),
      });

    assert.ok(result.brief);

    assert.equal(
      result.brief.title,
      "2026: THE FALL"
    );
  }
);

test(
  "Unrelated manager relationships are excluded",

  () => {
    const result =
      buildDocumentaryEditorialBrief({
        ...base,

        relationships: [
          {
            firstManagerId: "unknown-a",

            secondManagerId: "unknown-b",

            relationship: "cousins",
          },
        ],
      });

    assert.ok(result.brief);

    assert.equal(
      result.brief.relationships.length,
      0
    );
  }
);

test(
  "Duplicate relationship records are normalized",

  () => {
    const result =
      buildDocumentaryEditorialBrief({
        ...base,

        relationships: [
          {
            firstManagerId: "manager-a",

            secondManagerId: "manager-b",

            relationship: "brothers",
          },

          {
            firstManagerId: "manager-b",

            secondManagerId: "manager-a",

            relationship: "brothers",
          },
        ],
      });

    assert.ok(result.brief);

    assert.equal(
      result.brief.relationships.length,
      1
    );
  }
);

test(
  "Complete draft meets narration word budget",

  () => {
    const { script } = requireDraft();

    assert.ok(
      script.narrationWordCount >= 260
    );

    assert.ok(
      script.narrationWordCount <= 290
    );
  }
);

test(
  "Storyboard meets dynamic scene count",

  () => {
    const { script } = requireDraft();

    assert.ok(
      script.scenes.length >= 5
    );

    assert.ok(
      script.scenes.length <= 10
    );
  }
);

test(
  "Storyboard totals exactly 120 seconds",

  () => {
    const { script } = requireDraft();

    assert.equal(
      script.durationSeconds,
      120
    );

    assert.equal(
      script.totalFrames,
      3600
    );

    assert.equal(
      script.scenes.reduce(
        (sum, scene) =>
          sum + scene.durationSeconds,
        0
      ),
      120
    );
  }
);

test(
  "Scene timing is continuous without overlaps",

  () => {
    const { script } = requireDraft();

    let cursor = 0;

    for (const scene of script.scenes) {
      assert.equal(
        scene.startSeconds,
        cursor
      );

      assert.equal(
        scene.startFrame,
        cursor * 30
      );

      cursor = scene.endSeconds;

      assert.equal(
        scene.endFrame,
        cursor * 30
      );
    }

    assert.equal(cursor, 120);
  }
);

test(
  "Every scene fits narration pacing limits",

  () => {
    const { script } = requireDraft();

    for (const scene of script.scenes) {
      assert.ok(
        scene.durationSeconds >= 5
      );

      assert.ok(
        scene.wordCount * 60 /
          scene.durationSeconds <= 180
      );
    }
  }
);

test(
  "Every factual scene preserves source evidence",

  () => {
    const {
      script,
      brief,
    } = requireDraft();

    for (const scene of script.scenes) {
      if (
        scene.kind === "opening" ||
        scene.kind === "closing"
      ) {
        continue;
      }

      assert.equal(
        scene.evidenceIds.length,
        1
      );

      const fact =
        brief.evidence.find(
          story =>
            story.id ===
              scene.evidenceIds[0]
        );

      assert.ok(fact);

      assert.ok(
        scene.narration.includes(
          fact.evidence
        )
      );
    }
  }
);

test(
  "Championship is the final factual scene",

  () => {
    const { script } = requireDraft();

    assert.equal(
      script.scenes[0].kind,
      "opening"
    );

    assert.equal(
      script.scenes[
        script.scenes.length - 2
      ].kind,
      "championship"
    );

    assert.equal(
      script.scenes[
        script.scenes.length - 1
      ].kind,
      "closing"
    );
  }
);

test(
  "Documentary uses the established closing",

  () => {
    const { script } = requireDraft();

    assert.ok(
      script.narrationScript.endsWith(
        "ICE TF UP!"
      )
    );
  }
);

test(
  "Repeated generation is deterministic",

  () => {
    const first = requireDraft();

    const second = requireDraft();

    assert.deepEqual(
      first.script,
      second.script
    );
  }
);

test(
  "Reordered evidence preserves script identity",

  () => {
    const first = requireDraft();

    const second = generate({
      storylines:
        [...storylines].reverse(),
    });

    assert.ok(second.script);

    assert.equal(
      first.script.fingerprint,
      second.script.fingerprint
    );
  }
);

test(
  "Changed source evidence changes script identity",

  () => {
    const first = requireDraft();

    const second = generate({
      storylines:
        storylines.map(
          story =>
            story.id === "explosion-b"
              ? {
                  ...story,

                  evidence:
                    "Bravo recorded the highest official weekly team score with 191.40 points in Week 8.",
                }
              : story
        ),
    });

    assert.ok(second.script);

    assert.notEqual(
      first.script.fingerprint,
      second.script.fingerprint
    );
  }
);

test(
  "Script passes structural and fingerprint validation",

  () => {
    const {
      script,
      brief,
    } = requireDraft();

    assert.deepEqual(
      validateDocumentaryScript(
        script,
        brief
      ),
      []
    );
  }
);

test(
  "Modified narration invalidates script fingerprint",

  () => {
    const {
      script,
      brief,
    } = requireDraft();

    const modified =
      structuredClone(script);

    modified.scenes[1].narration +=
      " An invented claim.";

    assert.ok(
      validateDocumentaryScript(
        modified,
        brief
      ).length > 0
    );
  }
);

test(
  "Missing evidence reference invalidates script",

  () => {
    const {
      script,
      brief,
    } = requireDraft();

    const modified =
      structuredClone(script);

    modified.scenes[1].evidenceIds = [];

    assert.ok(
      validateDocumentaryScript(
        modified,
        brief
      ).length > 0
    );
  }
);

test(
  "Unknown evidence reference invalidates script",

  () => {
    const {
      script,
      brief,
    } = requireDraft();

    const modified =
      structuredClone(script);

    modified.scenes[1].evidenceIds = [
      "unknown-evidence",
    ];

    assert.ok(
      validateDocumentaryScript(
        modified,
        brief
      ).length > 0
    );
  }
);

test(
  "Overlapping storyboard timing is rejected",

  () => {
    const {
      script,
      brief,
    } = requireDraft();

    const modified =
      structuredClone(script);

    modified.scenes[1].startSeconds--;

    assert.ok(
      validateDocumentaryScript(
        modified,
        brief
      ).length > 0
    );
  }
);

test(
  "Incorrect frame timing is rejected",

  () => {
    const {
      script,
      brief,
    } = requireDraft();

    const modified =
      structuredClone(script);

    modified.scenes[1].endFrame++;

    assert.ok(
      validateDocumentaryScript(
        modified,
        brief
      ).length > 0
    );
  }
);

test(
  "Incorrect narration word count is rejected",

  () => {
    const {
      script,
      brief,
    } = requireDraft();

    const modified =
      structuredClone(script);

    modified.narrationWordCount = 300;

    assert.ok(
      validateDocumentaryScript(
        modified,
        brief
      ).length > 0
    );
  }
);

test(
  "Generated script integrates with production review",

  () => {
    const { script } = requireDraft();

    const result =
      planDocumentaryProduction({
        ...production,

        artifacts: {
          script: script.artifact,
        },
      });

    assert.equal(
      result.stage,
      "script-review"
    );

    assert.equal(
      result.status,
      "waiting"
    );

    assert.equal(
      result.readyForExecution,
      false
    );
  }
);

test(
  "Approved script advances to narration planning only",

  () => {
    const { script } = requireDraft();

    const result =
      planDocumentaryProduction({
        ...production,

        artifacts: {
          script: script.artifact,

          scriptApproval: {
            commissionerApproved: true,

            artifactFingerprint:
              script.fingerprint,
          },
        },
      });

    assert.equal(
      result.stage,
      "narration-production"
    );

    assert.equal(
      result.readyForExecution,
      false
    );

    assert.equal(
      result.narrationRequests,
      0
    );
  }
);

test(
  "Approval of an old script cannot approve changed evidence",

  () => {
    const first = requireDraft();

    const second = generate({
      storylines:
        storylines.map(
          story =>
            story.id === "explosion-b"
              ? {
                  ...story,

                  evidence:
                    "Bravo recorded the highest official weekly team score with 192.40 points in Week 8.",
                }
              : story
        ),
    });

    assert.ok(second.script);

    const result =
      planDocumentaryProduction({
        ...production,

        artifacts: {
          script:
            second.script.artifact,

          scriptApproval: {
            commissionerApproved: true,

            artifactFingerprint:
              first.script.fingerprint,
          },
        },
      });

    assert.equal(
      result.stage,
      "script-review"
    );
  }
);

test(
  "Minimum evidence selection can produce a five-scene documentary",

  () => {
    const result = generate({
      storylines:
        storylines.slice(0, 3),
    });

    assert.equal(
      result.status,
      "draft-generated",
      result.issues.join("; ")
    );

    assert.ok(result.script);

    assert.equal(
      result.script.scenes.length,
      5
    );
  }
);

test(
  "Oversized evidence is rejected instead of truncating facts",

  () => {
    const result = generate({
      storylines:
        storylines.map(
          story =>
            story.id === "comeback-a"
              ? {
                  ...story,

                  evidence:
                    Array(80)
                      .fill("evidence")
                      .join(" "),
                }
              : story
        ),
    });

    assert.equal(
      result.status,
      "blocked"
    );
  }
);

test(
  "Generated drafts never approve themselves",

  () => {
    const { script } = requireDraft();

    assert.equal(
      script.status,
      "draft"
    );

    assert.equal(
      script.commissionerReviewRequired,
      true
    );

    assert.equal(
      script.readyForNarration,
      false
    );

    assert.equal(
      script.readyForPublication,
      false
    );
  }
);

const example = requireDraft();

console.log("");

console.log(
  "EXAMPLE DOCUMENTARY TITLE:"
);

console.log(example.script.title);

console.log("");

console.log(
  "EXAMPLE DOCUMENTARY NARRATION:"
);

console.log(
  example.script.narrationScript
);

console.log("");

console.log(
  "EXAMPLE STORYBOARD:"
);

for (const scene of example.script.scenes) {
  console.log(
    `${scene.startSeconds}s–` +
    `${scene.endSeconds}s | ` +
    `${scene.headline} | ` +
    `${scene.wordCount} words`
  );
}

console.log("");

console.log(
  `Narration words: ${example.script.narrationWordCount}`
);

console.log(
  `Total duration: ${example.script.durationSeconds} seconds`
);

console.log(
  `Total frames: ${example.script.totalFrames}`
);

console.log("");

console.log(
  `SUCCESS: ${passed} documentary editorial tests passed.`
);

console.log("AI requests: 0");
console.log("Yahoo requests: 0");
console.log("Narration requests: 0");
console.log("Rendering requests: 0");
console.log("Database writes: 0");
console.log("Storage writes: 0");
console.log("Production spending: $0.00");