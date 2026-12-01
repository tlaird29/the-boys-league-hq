import assert from "node:assert/strict";

import {
  DOCUMENTARY_PRODUCTION_POLICY,
  DOCUMENTARY_PRODUCTION_STAGES,

  createDocumentaryFingerprint,
  createDocumentarySourceFingerprint,
  createDocumentaryRenderFingerprint,

  planDocumentaryProduction,
  getDocumentaryProductionReadiness,

  type DocumentaryHistoricalEvidence,
  type DocumentaryProductionInput,
  type DocumentaryProductionArtifacts,
  type DocumentaryArtifact,
} from "../lib/documentary-production";

import {
  SEASON_VIDEO_CONFIG,
} from "../lib/season-video-types";

let passed = 0;

function test(
  name: string,
  callback: () => void
) {
  callback();

  passed++;

  console.log(`PASS: ${name}`);
}

const NOW =
  new Date("2027-01-20T18:00:00Z");

function fingerprint(
  value: string
) {
  return createDocumentaryFingerprint([
    "test-fixture",
    value,
  ]);
}

const evidence: DocumentaryHistoricalEvidence = {
  season: 2026,

  archiveRevision: 1,

  archiveFingerprint:
    fingerprint("archive"),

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

const sourceFingerprint =
  createDocumentarySourceFingerprint(
    evidence
  );

const script: DocumentaryArtifact = {
  revision: 1,

  fingerprint:
    fingerprint("script"),

  sourceFingerprint,
};

const narration: DocumentaryArtifact = {
  revision: 1,

  fingerprint:
    fingerprint("narration"),

  sourceFingerprint:
    script.fingerprint,
};

const graphics: DocumentaryArtifact = {
  revision: 1,

  fingerprint:
    fingerprint("graphics"),

  sourceFingerprint:
    script.fingerprint,
};

const video: DocumentaryArtifact = {
  revision: 1,

  fingerprint:
    fingerprint("video"),

  sourceFingerprint:
    createDocumentaryRenderFingerprint(
      script.fingerprint,
      narration.fingerprint,
      graphics.fingerprint
    ),
};

const approvedScript: DocumentaryProductionArtifacts = {
  script,

  scriptApproval: {
    commissionerApproved: true,

    artifactFingerprint:
      script.fingerprint,
  },
};

const approvedNarration: DocumentaryProductionArtifacts = {
  ...approvedScript,

  narration,

  narrationVerified: true,
};

const approvedGraphics: DocumentaryProductionArtifacts = {
  ...approvedNarration,

  graphics,

  graphicsVerified: true,

  mediaRightsVerified: true,
};

const verifiedVideo: DocumentaryProductionArtifacts = {
  ...approvedGraphics,

  video,

  videoVerified: true,
};

const approvedVideo: DocumentaryProductionArtifacts = {
  ...verifiedVideo,

  finalApproval: {
    commissionerApproved: true,

    artifactFingerprint:
      video.fingerprint,
  },
};

const completeArtifacts: DocumentaryProductionArtifacts = {
  ...approvedVideo,

  publicationAuthorized: true,
};

const base: DocumentaryProductionInput = {
  season: 2026,

  now: NOW,

  evidence,
};

function plan(
  overrides:
    Partial<DocumentaryProductionInput> = {}
) {
  const result =
    planDocumentaryProduction({
      ...base,
      ...overrides,
    });

  assert.equal(
    result.readyForExecution,
    false
  );

  assert.equal(
    result.readyForRendering,
    false
  );

  assert.equal(
    result.readyForPublication,
    false
  );

  assert.equal(
    result.automaticSpendingEnabled,
    false
  );

  assert.equal(result.yahooRequests, 0);
  assert.equal(result.aiRequests, 0);
  assert.equal(result.narrationRequests, 0);
  assert.equal(result.renderingRequests, 0);
  assert.equal(result.databaseWrites, 0);
  assert.equal(result.storageWrites, 0);
  assert.equal(result.emailsSent, 0);
  assert.equal(result.amountSpentCents, 0);

  return result;
}

console.log(
  "THE BOYS LEAGUE HQ"
);

console.log(
  "Documentary Production Architecture Tests"
);

test(
  "Production specifications match existing video configuration",

  () => {
    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY
        .targetDurationSeconds,
      120
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY.width,
      SEASON_VIDEO_CONFIG.width
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY.height,
      1080
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY.fps,
      30
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY.format,
      "mp4"
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY
        .minimumNarrationWords,
      260
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY
        .maximumNarrationWords,
      290
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY
        .minimumScenes,
      5
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_POLICY
        .maximumScenes,
      10
    );
  }
);

test(
  "Production stages are unique and ordered",

  () => {
    assert.equal(
      DOCUMENTARY_PRODUCTION_STAGES.length,
      9
    );

    assert.equal(
      new Set(
        DOCUMENTARY_PRODUCTION_STAGES
      ).size,
      9
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_STAGES[0],
      "historical-evidence"
    );

    assert.equal(
      DOCUMENTARY_PRODUCTION_STAGES[8],
      "archive-publication"
    );
  }
);

test(
  "Invalid production date is rejected",

  () => {
    assert.equal(
      plan({
        now: new Date("invalid"),
      }).status,
      "blocked"
    );
  }
);

test(
  "Seasons before 2020 are rejected",

  () => {
    assert.equal(
      plan({
        season: 2019,
      }).status,
      "blocked"
    );
  }
);

test(
  "Future seasons are rejected",

  () => {
    assert.equal(
      plan({
        season: 2027,
      }).status,
      "blocked"
    );
  }
);

test(
  "Missing historical evidence waits safely",

  () => {
    const result = plan({
      evidence: null,
    });

    assert.equal(
      result.status,
      "waiting"
    );

    assert.equal(
      result.stage,
      "historical-evidence"
    );

    assert.equal(
      result.productionKey,
      null
    );
  }
);

test(
  "Mismatched historical season is rejected",

  () => {
    assert.equal(
      plan({
        evidence: {
          ...evidence,
          season: 2025,
        },
      }).status,
      "blocked"
    );
  }
);

test(
  "Invalid archive revision is rejected",

  () => {
    assert.equal(
      plan({
        evidence: {
          ...evidence,
          archiveRevision: 0,
        },
      }).status,
      "blocked"
    );
  }
);

test(
  "Invalid archive fingerprint is rejected",

  () => {
    assert.equal(
      plan({
        evidence: {
          ...evidence,
          archiveFingerprint: "invalid",
        },
      }).status,
      "blocked"
    );
  }
);

test(
  "Fictional demonstrations cannot enter official production",

  () => {
    assert.equal(
      plan({
        evidence: {
          ...evidence,
          fictional: true,
        },
      }).status,
      "blocked"
    );
  }
);

const requiredEvidence = [
  "seasonCompleted",
  "historicalCoverageVerified",
  "standingsVerified",
  "playerCoverageVerified",
  "sourceAccessAuthorized",
  "retentionAuthorized",
  "documentaryUseAuthorized",
  "commissionerArchiveApproved",
] as const;

for (const field of requiredEvidence) {
  test(
    `Missing ${field} blocks production`,

    () => {
      const result = plan({
        evidence: {
          ...evidence,
          [field]: false,
        },
      });

      assert.equal(
        result.status,
        "blocked"
      );

      assert.equal(
        result.stage,
        "historical-evidence"
      );
    }
  );
}

test(
  "Verified history creates a script production plan",

  () => {
    const result = plan();

    assert.equal(
      result.status,
      "planned"
    );

    assert.equal(
      result.stage,
      "script-generation"
    );

    assert.equal(
      result.revision,
      1
    );

    assert.ok(
      result.productionKey
    );
  }
);

test(
  "Repeated requests produce the same production identity",

  () => {
    assert.equal(
      plan().productionKey,
      plan().productionKey
    );
  }
);

test(
  "Changed archive revision creates a different source identity",

  () => {
    assert.notEqual(
      createDocumentarySourceFingerprint(
        evidence
      ),

      createDocumentarySourceFingerprint({
        ...evidence,
        archiveRevision: 2,
      })
    );
  }
);

test(
  "Changed archive content creates a different source identity",

  () => {
    assert.notEqual(
      sourceFingerprint,

      createDocumentarySourceFingerprint({
        ...evidence,

        archiveFingerprint:
          fingerprint("corrected-archive"),
      })
    );
  }
);

test(
  "Existing draft resumes the same production identity",

  () => {
    const result = plan({
      existingProductions: [
        {
          season: 2026,

          revision: 1,

          sourceFingerprint,

          status: "draft",
        },
      ],
    });

    assert.equal(
      result.productionKey,
      plan().productionKey
    );
  }
);

test(
  "Published documentary is not produced again",

  () => {
    const result = plan({
      existingProductions: [
        {
          season: 2026,

          revision: 1,

          sourceFingerprint,

          status: "published",
        },
      ],
    });

    assert.equal(
      result.status,
      "already-published"
    );
  }
);

test(
  "Changed archive requires revision review",

  () => {
    const result = plan({
      existingProductions: [
        {
          season: 2026,

          revision: 1,

          sourceFingerprint:
            fingerprint("old-source"),

          status: "published",
        },
      ],
    });

    assert.equal(
      result.status,
      "revision-review-required"
    );
  }
);

test(
  "Multiple active documentary revisions are rejected",

  () => {
    const result = plan({
      existingProductions: [
        {
          season: 2026,
          revision: 1,
          sourceFingerprint,
          status: "draft",
        },
        {
          season: 2026,
          revision: 2,
          sourceFingerprint,
          status: "in-production",
        },
      ],
    });

    assert.equal(
      result.status,
      "blocked"
    );
  }
);

test(
  "Duplicate revision identifiers are rejected",

  () => {
    const result = plan({
      existingProductions: [
        {
          season: 2026,
          revision: 1,
          sourceFingerprint,
          status: "superseded",
        },
        {
          season: 2026,
          revision: 1,
          sourceFingerprint,
          status: "draft",
        },
      ],
    });

    assert.equal(
      result.status,
      "blocked"
    );
  }
);

test(
  "Superseded production cannot be recreated automatically",

  () => {
    const result = plan({
      existingProductions: [
        {
          season: 2026,
          revision: 1,
          sourceFingerprint,
          status: "superseded",
        },
      ],
    });

    assert.equal(
      result.status,
      "revision-review-required"
    );
  }
);

test(
  "Revision numbers cannot skip ahead",

  () => {
    assert.equal(
      plan({
        requestedRevision: 4,
      }).status,
      "blocked"
    );
  }
);

test(
  "Unapproved script waits for commissioner review",

  () => {
    const result = plan({
      artifacts: {
        script,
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
  }
);

test(
  "Script approval must match the current script fingerprint",

  () => {
    const result = plan({
      artifacts: {
        script,

        scriptApproval: {
          commissionerApproved: true,

          artifactFingerprint:
            fingerprint("old-script"),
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
  "Script must match the current archive source",

  () => {
    const result = plan({
      artifacts: {
        script: {
          ...script,

          sourceFingerprint:
            fingerprint("wrong-archive"),
        },
      },
    });

    assert.equal(
      result.status,
      "blocked"
    );

    assert.equal(
      result.stage,
      "script-generation"
    );
  }
);

test(
  "Script must match the production revision",

  () => {
    assert.equal(
      plan({
        artifacts: {
          script: {
            ...script,
            revision: 2,
          },
        },
      }).status,
      "blocked"
    );
  }
);

test(
  "Approved script advances to narration planning",

  () => {
    assert.equal(
      plan({
        artifacts: approvedScript,
      }).stage,
      "narration-production"
    );
  }
);

test(
  "Narration requires synchronization verification",

  () => {
    const result = plan({
      artifacts: {
        ...approvedScript,

        narration,
      },
    });

    assert.equal(
      result.status,
      "waiting"
    );

    assert.equal(
      result.stage,
      "narration-production"
    );
  }
);

test(
  "Outdated narration is rejected",

  () => {
    const result = plan({
      artifacts: {
        ...approvedNarration,

        narration: {
          ...narration,

          sourceFingerprint:
            fingerprint("old-script"),
        },
      },
    });

    assert.equal(
      result.status,
      "blocked"
    );

    assert.equal(
      result.stage,
      "narration-production"
    );
  }
);

test(
  "Verified narration advances to graphics planning",

  () => {
    assert.equal(
      plan({
        artifacts: approvedNarration,
      }).stage,
      "graphics-production"
    );
  }
);

test(
  "Graphics require verification and media rights",

  () => {
    const result = plan({
      artifacts: {
        ...approvedGraphics,

        mediaRightsVerified: false,
      },
    });

    assert.equal(
      result.status,
      "waiting"
    );

    assert.equal(
      result.stage,
      "graphics-production"
    );
  }
);

test(
  "Outdated graphics are rejected",

  () => {
    const result = plan({
      artifacts: {
        ...approvedGraphics,

        graphics: {
          ...graphics,

          sourceFingerprint:
            fingerprint("old-script"),
        },
      },
    });

    assert.equal(
      result.status,
      "blocked"
    );

    assert.equal(
      result.stage,
      "graphics-production"
    );
  }
);

test(
  "Approved assets advance to rendering planning",

  () => {
    assert.equal(
      plan({
        artifacts: approvedGraphics,
      }).stage,
      "video-rendering"
    );
  }
);

test(
  "Video requires technical verification",

  () => {
    const result = plan({
      artifacts: {
        ...verifiedVideo,

        videoVerified: false,
      },
    });

    assert.equal(
      result.status,
      "waiting"
    );

    assert.equal(
      result.stage,
      "video-rendering"
    );
  }
);

test(
  "Changed narration invalidates the previous video",

  () => {
    const result = plan({
      artifacts: {
        ...verifiedVideo,

        narration: {
          ...narration,

          fingerprint:
            fingerprint("new-narration"),
        },
      },
    });

    assert.equal(
      result.status,
      "blocked"
    );

    assert.equal(
      result.stage,
      "video-rendering"
    );
  }
);

test(
  "Changed graphics invalidate the previous video",

  () => {
    const result = plan({
      artifacts: {
        ...verifiedVideo,

        graphics: {
          ...graphics,

          fingerprint:
            fingerprint("new-graphics"),
        },
      },
    });

    assert.equal(
      result.status,
      "blocked"
    );

    assert.equal(
      result.stage,
      "video-rendering"
    );
  }
);

test(
  "Verified video requires final commissioner approval",

  () => {
    assert.equal(
      plan({
        artifacts: verifiedVideo,
      }).stage,
      "final-review"
    );
  }
);

test(
  "Approval of an older video cannot approve a new render",

  () => {
    const result = plan({
      artifacts: {
        ...approvedVideo,

        video: {
          ...video,

          fingerprint:
            fingerprint("new-video"),
        },
      },
    });

    assert.equal(
      result.stage,
      "final-review"
    );

    assert.equal(
      result.status,
      "waiting"
    );
  }
);

test(
  "Final approval does not replace publication authorization",

  () => {
    const result = plan({
      artifacts: approvedVideo,
    });

    assert.equal(
      result.stage,
      "publication-authorization"
    );

    assert.equal(
      result.status,
      "waiting"
    );
  }
);

test(
  "Complete evidence does not activate production publication",

  () => {
    const result = plan({
      artifacts: completeArtifacts,
    });

    assert.equal(
      result.stage,
      "archive-publication"
    );

    assert.equal(
      result.status,
      "planned"
    );

    assert.equal(
      result.readyForPublication,
      false
    );

    assert.equal(
      result.automaticPublicationEnabled,
      false
    );
  }
);

test(
  "Edited script invalidates the previous script approval",

  () => {
    const result = plan({
      artifacts: {
        ...completeArtifacts,

        script: {
          ...script,

          fingerprint:
            fingerprint("edited-script"),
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
  "Approving an edited script does not authorize outdated narration",

  () => {
    const editedScript = {
      ...script,

      fingerprint:
        fingerprint("edited-script"),
    };

    const result = plan({
      artifacts: {
        ...completeArtifacts,

        script: editedScript,

        scriptApproval: {
          commissionerApproved: true,

          artifactFingerprint:
            editedScript.fingerprint,
        },
      },
    });

    assert.equal(
      result.stage,
      "narration-production"
    );

    assert.equal(
      result.status,
      "blocked"
    );
  }
);

test(
  "All production spending remains disabled",

  () => {
    const readiness =
      getDocumentaryProductionReadiness();

    assert.equal(
      readiness.authorizedBudgetCents,
      0
    );

    assert.equal(
      readiness.amountSpentCents,
      0
    );

    assert.equal(
      readiness.productionActivationEnabled,
      false
    );

    assert.equal(
      readiness.readyForPublication,
      false
    );

    assert.equal(
      readiness.policy
        .automaticSpendingEnabled,
      false
    );

    assert.equal(
      readiness.policy
        .automaticNarrationEnabled,
      false
    );

    assert.equal(
      readiness.policy
        .automaticRenderingEnabled,
      false
    );
  }
);

console.log("");

console.log(
  `SUCCESS: ${passed} documentary production tests passed.`
);

console.log(
  "Production Yahoo requests: 0"
);

console.log(
  "Production AI requests: 0"
);

console.log(
  "Narration requests: 0"
);

console.log(
  "Rendering requests: 0"
);

console.log(
  "Production database writes: 0"
);

console.log(
  "Production storage writes: 0"
);

console.log(
  "Emails sent: 0"
);

console.log(
  "Production spending: $0.00"
);