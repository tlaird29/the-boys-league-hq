import type {
  AnnualAwardReview,
} from "./annual-award-review";

import {
  validateAnnualAwardEvidence,
} from "./annual-award-evidence-validation";

export const ANNUAL_DOCUMENTARY_POLICY =
  Object.freeze({
    targetDurationSeconds: 120,
    minimumDurationSeconds: 100,
    maximumDurationSeconds: 140,
    commissionerApprovalRequired: true,
    automaticPublicationEnabled: false,
    paidGenerationEnabled: false,
  });

export type DocumentaryScene = {
  id: string;
  title: string;
  durationSeconds: number;
  narration: string;
  evidenceAwardIds: string[];
};

export type AnnualDocumentaryDraft = {
  season: number;
  awardRevision: number;
  revision: number;
  title: string;
  status:
    | "blocked"
    | "awaiting-review"
    | "approved";
  durationSeconds: number;
  scenes: DocumentaryScene[];
  issues: string[];
  approvedAt: string | null;
  approvedBy: string | null;
  renderingEnabled: false;
  publicationEnabled: false;
};

export function prepareAnnualDocumentary(
  review: AnnualAwardReview,
  authorization: {
    historicalCoverageVerified: boolean;
    publicationAuthorized: boolean;
  }
): AnnualDocumentaryDraft {
  const draft: AnnualDocumentaryDraft = {
    season: review.season,
    awardRevision: review.revision,
    revision: 1,
    title: `THE ${review.season} FILES`,
    status: "blocked",
    durationSeconds: 0,
    scenes: [],
    issues: [],
    approvedAt: null,
    approvedBy: null,
    renderingEnabled: false,
    publicationEnabled: false,
  };

  if (
    review.status !== "approved" ||
    !review.approvedAt ||
    !review.approvedBy
  ) {
    return {
      ...draft,
      issues: [
        "Annual awards require commissioner approval.",
      ],
    };
  }

  const validation =
    validateAnnualAwardEvidence({
      season: review.season,
      seasonComplete: true,
      historicalCoverageVerified:
        authorization.historicalCoverageVerified,
      publicationAuthorized:
        authorization.publicationAuthorized,
      awards: review.awards,
    });

  if (!validation.publicationReady) {
    return {
      ...draft,
      issues: validation.issues.length > 0
        ? validation.issues
        : ["Annual award evidence is incomplete."],
    };
  }

  function describeAward(id: string) {
    const award = review.awards.find(
      item => item.id === id
    );

    if (!award) {
      throw new Error(
        `Missing documentary evidence: ${id}`
      );
    }

    const recipients =
      award.recipients.map(recipient => {
        const identity =
          recipient.playerName
            ? `${recipient.playerName}, managed by ${recipient.managerName}`
            : `${recipient.teamName}, managed by ${recipient.managerName}`;

        const value =
          typeof recipient.value === "number"
            ? ` — ${recipient.value} ${recipient.unit ?? ""}`
            : "";

        const week =
          recipient.week !== undefined
            ? ` in Week ${recipient.week}`
            : "";

        return `${identity}${value}${week}`;
      });

    return (
      `${award.name}: ` +
      recipients.join("; ") +
      "."
    );
  }

  const sceneDefinitions = [
    {
      id: "opening",
      title: "Another Chapter",
      durationSeconds: 10,
      awards: [],
    },
    {
      id: "championship",
      title: "The Champion",
      durationSeconds: 20,
      awards: [
        "champion",
        "manager-of-year",
      ],
    },
    {
      id: "dominance",
      title: "The League's Heavyweights",
      durationSeconds: 20,
      awards: [
        "goat-of-year",
        "highest-scoring-team",
        "performance-of-year",
      ],
    },
    {
      id: "players",
      title: "The Players Who Delivered",
      durationSeconds: 20,
      awards: [
        "league-mvp",
        "draft-steal",
        "trade-of-year",
      ],
    },
    {
      id: "shame",
      title: "The Hall of Shame",
      durationSeconds: 25,
      awards: [
        "bum-of-year",
        "collapse",
        "draft-disaster",
        "trade-robbery",
        "worst-weekly-score",
        "last-place",
      ],
    },
    {
      id: "legacy",
      title: "The Season in History",
      durationSeconds: 15,
      awards: [],
    },
    {
      id: "closing",
      title: "Until Next Season",
      durationSeconds: 10,
      awards: [],
    },
  ];

  try {
    const scenes: DocumentaryScene[] =
      sceneDefinitions.map(scene => {
        let narration = scene.awards
          .map(describeAward)
          .join(" ");

        if (scene.id === "opening") {
          narration =
            `Welcome to the ${review.season} ` +
            "edition of The Boys League HQ. " +
            "Another chapter in league history.";
        }

        if (scene.id === "legacy") {
          narration =
            "The trophies have been awarded. " +
            "The results are part of league history. " +
            "The receipts aren't going anywhere.";
        }

        if (scene.id === "closing") {
          narration =
            "Until next season, boys. ICE TF UP!";
        }

        return {
          id: scene.id,
          title: scene.title,
          durationSeconds:
            scene.durationSeconds,
          narration,
          evidenceAwardIds: [
            ...scene.awards,
          ],
        };
      });

    return {
      ...draft,
      status: "awaiting-review",
      scenes,
      durationSeconds: scenes.reduce(
        (total, scene) =>
          total + scene.durationSeconds,
        0
      ),
    };
  } catch (error) {
    return {
      ...draft,
      issues: [
        error instanceof Error
          ? error.message
          : "Documentary preparation failed.",
      ],
    };
  }
}

export function approveAnnualDocumentary(
  draft: AnnualDocumentaryDraft,
  request: {
    season: number;
    revision: number;
    awardRevision: number;
    commissionerId: string;
    commissionerAuthorized: boolean;
  },
  now = new Date()
): AnnualDocumentaryDraft {
  function reject(issue: string) {
    return {
      ...draft,
      issues: [issue],
    };
  }

  if (
    !request.commissionerAuthorized ||
    !request.commissionerId.trim()
  ) {
    return reject(
      "Commissioner authorization required."
    );
  }

  if (
    draft.status !== "awaiting-review" ||
    draft.season !== request.season ||
    draft.revision !== request.revision ||
    draft.awardRevision !==
      request.awardRevision
  ) {
    return reject(
      "Documentary season or revision mismatch."
    );
  }

  if (!Number.isFinite(now.getTime())) {
    return reject(
      "Invalid approval timestamp."
    );
  }

  const duration = draft.scenes.reduce(
    (total, scene) =>
      total + scene.durationSeconds,
    0
  );

  if (
    duration !== draft.durationSeconds ||
    duration <
      ANNUAL_DOCUMENTARY_POLICY
        .minimumDurationSeconds ||
    duration >
      ANNUAL_DOCUMENTARY_POLICY
        .maximumDurationSeconds ||
    draft.scenes.some(
      scene =>
        !scene.narration.trim() ||
        !Number.isFinite(
          scene.durationSeconds
        ) ||
        scene.durationSeconds <= 0
    )
  ) {
    return reject(
      "Invalid documentary content or duration."
    );
  }

  return {
    ...draft,
    revision: draft.revision + 1,
    status: "approved",
    approvedAt: now.toISOString(),
    approvedBy: request.commissionerId,
    issues: [],
    renderingEnabled: false,
    publicationEnabled: false,
  };
}
