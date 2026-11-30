
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

export type NewsletterEvidence = {
  commissionerVerified: boolean;
  leagueVerified: boolean;
  weekFinalized: boolean;
  matchupsVerified: boolean;
  playerScoringVerified: boolean;
  accuracyTestsPassed: boolean;
  articleGenerated: boolean;
  articleValidated: boolean;
  draftSaved: boolean;
  emailDelivered: boolean;
  commissionerApproved: boolean;
  approvedVersionMatches: boolean;
  published: boolean;
};

export function emptyNewsletterEvidence():
  NewsletterEvidence {
  return {
    commissionerVerified: false,
    leagueVerified: false,
    weekFinalized: false,
    matchupsVerified: false,
    playerScoringVerified: false,
    accuracyTestsPassed: false,
    articleGenerated: false,
    articleValidated: false,
    draftSaved: false,
    emailDelivered: false,
    commissionerApproved: false,
    approvedVersionMatches: false,
    published: false,
  };
}

export function evaluateNewsletterWorkflow(
  evidence: NewsletterEvidence =
    emptyNewsletterEvidence()
) {
  const policy =
    getHistoricalAccessPolicy();

  const permissions =
    policy.permissions;

  const requirements = [
    {
      id: "retrieval",
      label: "Yahoo retrieval authorized",
      complete:
        permissions.personalRetrieval,
    },
    {
      id: "retention",
      label: "Newsletter retention authorized",
      complete:
        permissions.historicalRetention,
    },
    {
      id: "automation",
      label: "Automatic import authorized",
      complete:
        permissions.automaticImport,
    },
    {
      id: "ai",
      label: "AI processing authorized",
      complete:
        permissions.aiProcessing,
    },
    {
      id: "delivery",
      label: "Newsletter delivery authorized",
      complete:
        permissions.newsletterDelivery,
    },
    {
      id: "publication",
      label: "League publication authorized",
      complete:
        permissions.leaguePublication,
    },
    {
      id: "commissioner",
      label: "Commissioner identity verified",
      complete:
        evidence.commissionerVerified,
    },
    {
      id: "league",
      label: "League identity verified",
      complete:
        evidence.leagueVerified,
    },
    {
      id: "week",
      label: "Scoring week finalized",
      complete:
        evidence.weekFinalized,
    },
    {
      id: "matchups",
      label: "All matchups reconciled",
      complete:
        evidence.matchupsVerified,
    },
    {
      id: "players",
      label: "Player scoring reconciled",
      complete:
        evidence.playerScoringVerified,
    },
    {
      id: "tests",
      label: "Accuracy tests passed",
      complete:
        evidence.accuracyTestsPassed,
    },
  ];

  const generationReady =
    requirements.every(
      item => item.complete === true
    );

  const deliveryReady =
    generationReady &&
    evidence.articleGenerated &&
    evidence.articleValidated &&
    evidence.draftSaved;

  const publicationReady =
    deliveryReady &&
    evidence.emailDelivered &&
    evidence.commissionerApproved &&
    evidence.approvedVersionMatches;

  const blockers =
    requirements
      .filter(item => !item.complete)
      .map(item => item.label);

  let stage:
    | "blocked"
    | "ready-for-generation"
    | "awaiting-article-validation"
    | "ready-for-delivery"
    | "awaiting-commissioner-approval"
    | "ready-for-publication"
    | "published";

  if (!generationReady) {
    stage = "blocked";
  } else if (!evidence.articleGenerated) {
    stage = "ready-for-generation";
  } else if (!deliveryReady) {
    stage = "awaiting-article-validation";
  } else if (!evidence.emailDelivered) {
    stage = "ready-for-delivery";
  } else if (!publicationReady) {
    stage = "awaiting-commissioner-approval";
  } else if (evidence.published) {
    stage = "published";
  } else {
    stage = "ready-for-publication";
  }

  return {
    stage,

    requirements,

    blockers,

    generationReady,

    deliveryReady,

    publicationReady,

    // Readiness is not execution.
    // Trusted production evidence and
    // authorized execution are required.

    automaticExecutionEnabled: false,

    fictionalTestingAllowed: true,

    commissionerApprovalRequired: true,

    revisionRequiresNewApproval: true,

    preservePreviousPublishedEdition: true,

    yahooRequests: 0,
    aiRequests: 0,
    emailsSent: 0,
    databaseWrites: 0,
  };
}
