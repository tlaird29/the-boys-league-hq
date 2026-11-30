
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

export type ProductionEvidence = {
  yahooConnectionVerified: boolean;
  commissionerIdentityVerified: boolean;
  leagueIdentityVerified: boolean;
  historicalAccuracyVerified: boolean;
  currentWeekAccuracyVerified: boolean;
  automatedTestsPassed: boolean;
  emailDeliveryVerified: boolean;
  newsletterReviewVerified: boolean;
  documentaryRenderingVerified: boolean;
  documentaryReviewVerified: boolean;
  attributionVerified: boolean;
};

export function emptyProductionEvidence():
  ProductionEvidence {
  return {
    yahooConnectionVerified: false,
    commissionerIdentityVerified: false,
    leagueIdentityVerified: false,
    historicalAccuracyVerified: false,
    currentWeekAccuracyVerified: false,
    automatedTestsPassed: false,
    emailDeliveryVerified: false,
    newsletterReviewVerified: false,
    documentaryRenderingVerified: false,
    documentaryReviewVerified: false,
    attributionVerified: false,
  };
}

type Requirement = {
  name: string;
  satisfied: boolean;
};

function assess(
  requirements: Requirement[]
) {
  const blockers = requirements
    .filter(item => !item.satisfied)
    .map(item => item.name);

  return {
    ready: blockers.length === 0,

    requirements,

    blockers,

    completed:
      requirements.length -
      blockers.length,

    total: requirements.length,
  };
}

export function evaluateProductionReadiness(
  evidence: ProductionEvidence =
    emptyProductionEvidence()
) {
  const policy =
    getHistoricalAccessPolicy();

  const permissions =
    policy.permissions;

  const coreRequirements: Requirement[] = [
    {
      name: "Yahoo connection verified",
      satisfied:
        evidence.yahooConnectionVerified === true,
    },
    {
      name: "Commissioner identity verified",
      satisfied:
        evidence.commissionerIdentityVerified === true,
    },
    {
      name: "League identity verified",
      satisfied:
        evidence.leagueIdentityVerified === true,
    },
    {
      name: "Personal retrieval authorized",
      satisfied:
        permissions.personalRetrieval === true,
    },
    {
      name: "Automated accuracy tests passed",
      satisfied:
        evidence.automatedTestsPassed === true,
    },
  ];

  const personalRetrieval =
    assess(coreRequirements);

  const historicalImport = assess([
    ...coreRequirements,
    {
      name: "Historical accuracy verified",
      satisfied:
        evidence.historicalAccuracyVerified === true,
    },
    {
      name: "Historical retention authorized",
      satisfied:
        permissions.historicalRetention === true,
    },
    {
      name: "Automatic import authorized",
      satisfied:
        policy.automaticHistoricalImportAllowed,
    },
  ]);

  const recordsPublication = assess([
    ...historicalImport.requirements,
    {
      name: "League publication authorized",
      satisfied:
        permissions.leaguePublication === true,
    },
    {
      name: "Yahoo attribution verified",
      satisfied:
        evidence.attributionVerified === true,
    },
  ]);

  const weeklyNewsletter = assess([
    ...coreRequirements,
    {
      name: "Current week accuracy verified",
      satisfied:
        evidence.currentWeekAccuracyVerified === true,
    },
    {
      name: "AI processing authorized",
      satisfied:
        permissions.aiProcessing === true,
    },
    {
      name: "Newsletter automation authorized",
      satisfied:
        policy.automaticNewsletterAllowed,
    },
    {
      name: "Email delivery verified",
      satisfied:
        evidence.emailDeliveryVerified === true,
    },
    {
      name: "Newsletter approval verified",
      satisfied:
        evidence.newsletterReviewVerified === true,
    },
    {
      name: "Yahoo attribution verified",
      satisfied:
        evidence.attributionVerified === true,
    },
  ]);

  const documentaryProduction = assess([
    ...historicalImport.requirements,
    {
      name: "Documentary production authorized",
      satisfied:
        policy.documentaryProductionAllowed,
    },
    {
      name: "Rendering verified",
      satisfied:
        evidence.documentaryRenderingVerified === true,
    },
    {
      name: "Documentary review verified",
      satisfied:
        evidence.documentaryReviewVerified === true,
    },
  ]);

  const documentaryPublication = assess([
    ...documentaryProduction.requirements,
    {
      name: "Documentary publication authorized",
      satisfied:
        policy.documentaryPublicationAllowed,
    },
    {
      name: "Yahoo attribution verified",
      satisfied:
        evidence.attributionVerified === true,
    },
  ]);

  return {
    personalRetrieval,
    historicalImport,
    recordsPublication,
    weeklyNewsletter,
    documentaryProduction,
    documentaryPublication,

    fullProductionReady:
      recordsPublication.ready &&
      weeklyNewsletter.ready &&
      documentaryPublication.ready,

    fictionalDevelopmentAllowed: true,

    automaticActivationEnabled: false,

    commercialUseAllowed:
      policy.commercialUseAllowed,
  };
}
