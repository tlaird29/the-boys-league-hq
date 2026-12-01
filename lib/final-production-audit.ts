import "server-only";

import {
  evaluateProductionReadiness,
} from "./production-readiness";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  assessBltiProductionReadiness,
} from "./blti-production-readiness";

import {
  getDocumentaryCoordinatorStatus,
} from "./documentary-coordinator";

export const FINAL_PRODUCTION_AUDIT_POLICY = {
  version: "1.0.0",
  automaticActivationEnabled: false,
  automaticPublicationEnabled: false,
  automaticSpendingEnabled: false,
  requireCommissionerApproval: true,
  requireIndependentVerification: true,
  requireAuthorizedDataSources: true,
  requireProductionRecoveryTesting: true,
} as const;

export type ActivationRequirement = {
  id: string;
  title: string;
  description: string;
};

export type ActivationGroup = {
  id: string;
  title: string;
  requirements: readonly ActivationRequirement[];
};

export const ACTIVATION_GROUPS:
  readonly ActivationGroup[] = [
    {
      id: "authorization",
      title: "DATA ACCESS AND AUTHORIZATION",
      requirements: [
        {
          id: "yahoo-approval",
          title: "Yahoo API authorization",
          description:
            "Confirm approved access scope and any provider restrictions.",
        },
        {
          id: "yahoo-identity",
          title: "Commissioner and league identity",
          description:
            "Verify the authenticated account and correct historical league identifiers.",
        },
        {
          id: "retention-rights",
          title: "Historical retention authorization",
          description:
            "Confirm permission to retain historical fantasy data.",
        },
        {
          id: "publication-rights",
          title: "League publication authorization",
          description:
            "Confirm permitted display, audience and redistribution scope.",
        },
        {
          id: "ai-rights",
          title: "AI and documentary processing",
          description:
            "Confirm permission to process source data using AI and media providers.",
        },
        {
          id: "attribution",
          title: "Provider attribution",
          description:
            "Verify required attribution on every applicable published surface.",
        },
      ],
    },
    {
      id: "historical",
      title: "HISTORICAL DATA AND RECORDS",
      requirements: [
        {
          id: "historical-import",
          title: "Authorized historical importer",
          description:
            "Connect the approved retrieval provider to the historical processing pipeline.",
        },
        {
          id: "historical-coverage",
          title: "Historical season coverage",
          description:
            "Reconcile all available seasons beginning in 2020.",
        },
        {
          id: "manager-identity",
          title: "Manager identity reconciliation",
          description:
            "Verify historical team names, ownership and former manager exclusions.",
        },
        {
          id: "league-scoring",
          title: "League scoring reconciliation",
          description:
            "Verify scoring rules, weekly totals and historical rule changes.",
        },
        {
          id: "historical-playoffs",
          title: "Championship and playoff accuracy",
          description:
            "Reconcile official standings, championship results and playoff brackets.",
        },
        {
          id: "historical-players",
          title: "Historical player records",
          description:
            "Verify player identities, weekly performances and season totals.",
        },
        {
          id: "historical-storage",
          title: "Authorized archive storage",
          description:
            "Implement and verify restricted production archive writing and reading.",
        },
        {
          id: "historical-publication",
          title: "Historical website publication",
          description:
            "Connect approved records, awards, rivalries and rafters to verified archives.",
        },
      ],
    },
    {
      id: "newsletter",
      title: "WEEKLY NEWSPAPER AND EMAIL",
      requirements: [
        {
          id: "weekly-source",
          title: "Verified weekly source data",
          description:
            "Connect complete matchup, lineup, player and projection evidence.",
        },
        {
          id: "weekly-generation",
          title: "Authorized newsletter generation",
          description:
            "Connect verified weekly evidence to the editorial generation workflow.",
        },
        {
          id: "weekly-provenance",
          title: "Draft provenance",
          description:
            "Bind every draft and revision to its verified source and fingerprint.",
        },
        {
          id: "weekly-email",
          title: "Commissioner-only email delivery",
          description:
            "Verify production sender configuration and exact-draft approval delivery.",
        },
        {
          id: "weekly-approval",
          title: "Authenticated approval workflow",
          description:
            "Verify editing, regeneration, stale approval rejection and publication.",
        },
        {
          id: "weekly-archive",
          title: "Permanent newsletter archive",
          description:
            "Preserve published editions until an approved replacement is available.",
        },
        {
          id: "weekly-automation",
          title: "Wednesday automation",
          description:
            "Verify scheduled execution, duplicate protection and failure recovery.",
        },
      ],
    },
    {
      id: "trade",
      title: "TRADE INTELLIGENCE",
      requirements: [
        {
          id: "trade-provider-rights",
          title: "External valuation provider authorization",
          description:
            "Verify permitted retrieval, retention and display of provider data.",
        },
        {
          id: "trade-calibration",
          title: "Historical trade calibration",
          description:
            "Calibrate the model against authorized historical league trades.",
        },
        {
          id: "trade-live-data",
          title: "Live statistical and roster inputs",
          description:
            "Verify player identities, availability, projections and complete weeks.",
        },
        {
          id: "trade-production-storage",
          title: "Production valuation storage",
          description:
            "Connect the restricted valuation writer and reader.",
        },
        {
          id: "trade-locking",
          title: "Distributed refresh protection",
          description:
            "Connect and verify atomic lock ownership and recovery.",
        },
        {
          id: "trade-interface",
          title: "Live trade evaluation",
          description:
            "Verify real player selection, package adjustments and team context.",
        },
        {
          id: "trade-approval",
          title: "Official trade policy approval",
          description:
            "Verify the 25-point threshold, Good Faith analysis and commissioner approval.",
        },
      ],
    },
    {
      id: "documentaries",
      title: "SEASON DOCUMENTARIES",
      requirements: [
        {
          id: "documentary-evidence",
          title: "Verified historical storylines",
          description:
            "Connect authorized season archives to the documentary storyline engine.",
        },
        {
          id: "documentary-review",
          title: "Persistent production reviews",
          description:
            "Implement authenticated script editing, regeneration and approval persistence.",
        },
        {
          id: "documentary-narration",
          title: "Authorized narration provider",
          description:
            "Generate original narration with verified timing and pronunciation.",
        },
        {
          id: "documentary-renderer",
          title: "Actual graphics and video renderer",
          description:
            "Render synchronized narration, graphics and video into a complete MP4.",
        },
        {
          id: "documentary-inspection",
          title: "Independent media inspection",
          description:
            "Verify codecs, audio presence, duration, dimensions and content fingerprints.",
        },
        {
          id: "documentary-budget",
          title: "Media production budget",
          description:
            "Approve provider costs and enforce per-job and aggregate spending limits.",
        },
        {
          id: "documentary-storage",
          title: "Private video storage",
          description:
            "Configure private storage, restricted upload and authorized revision replacement.",
        },
        {
          id: "documentary-playback",
          title: "Published documentary playback",
          description:
            "Connect approved media to season archives through authorized signed URLs.",
        },
        {
          id: "documentary-final-approval",
          title: "Final publication approval",
          description:
            "Require commissioner approval of the exact verified video fingerprint.",
        },
        {
          id: "documentary-automation",
          title: "Postseason production automation",
          description:
            "Verify completed-season triggering, distributed locking and recovery.",
        },
      ],
    },
    {
      id: "infrastructure",
      title: "SECURITY AND INFRASTRUCTURE",
      requirements: [
        {
          id: "security-auth",
          title: "Production authentication",
          description:
            "Verify commissioner sign-in, session refresh, sign-out and unauthorized access.",
        },
        {
          id: "security-secrets",
          title: "Credential and token protection",
          description:
            "Audit environment variables, OAuth token storage and secret exposure.",
        },
        {
          id: "security-database",
          title: "Database permissions",
          description:
            "Verify RLS, function permissions and least-privilege production access.",
        },
        {
          id: "security-dependencies",
          title: "Dependency security",
          description:
            "Review dependency advisories and remediate applicable vulnerabilities.",
        },
        {
          id: "security-mutations",
          title: "Protected state-changing requests",
          description:
            "Verify authorization, input validation and cross-site request protections.",
        },
        {
          id: "infrastructure-cron",
          title: "Production scheduler",
          description:
            "Verify actual cron execution, Boise scheduling and legacy scheduler migration.",
        },
        {
          id: "infrastructure-recovery",
          title: "Backup and recovery",
          description:
            "Verify database backups, restoration and recovery procedures.",
        },
        {
          id: "infrastructure-monitoring",
          title: "Operational monitoring",
          description:
            "Verify failure notifications, logs and secret-safe error reporting.",
        },
        {
          id: "infrastructure-budget",
          title: "Provider spending safeguards",
          description:
            "Verify AI usage limits, media costs, email limits and hosting allowances.",
        },
        {
          id: "infrastructure-browser",
          title: "Authenticated browser verification",
          description:
            "Verify actual commissioner workflows on desktop and mobile.",
        },
        {
          id: "infrastructure-release",
          title: "Final release authorization",
          description:
            "Record commissioner approval of the exact verified production release.",
        },
      ],
    },
  ];

export function getFinalProductionAudit(
  now = new Date()
) {
  const historical =
    getHistoricalAccessPolicy();

  const production =
    evaluateProductionReadiness();

  const trade =
    assessBltiProductionReadiness();

  const documentary =
    getDocumentaryCoordinatorStatus(now);

  const groups =
    ACTIVATION_GROUPS.map(group => ({
      id: group.id,
      title: group.title,

      requirements:
        group.requirements.map(requirement => ({
          ...requirement,
          status: "pending-verification" as const,
          verified: false,
        })),

      totalRequirements:
        group.requirements.length,

      verifiedRequirements: 0,
    }));

  const totalRequirements =
    groups.reduce(
      (total, group) =>
        total + group.totalRequirements,
      0
    );

  const authorizationFlags = {
    personalRetrieval:
      historical.permissions.personalRetrieval,

    historicalRetention:
      historical.permissions.historicalRetention,

    aiProcessing:
      historical.permissions.aiProcessing,

    leaguePublication:
      historical.permissions.leaguePublication,

    automaticHistoricalImport:
      historical.automaticHistoricalImportAllowed,

    automaticNewsletter:
      historical.automaticNewsletterAllowed,

    documentaryProduction:
      historical.documentaryProductionAllowed,

    documentaryPublication:
      historical.documentaryPublicationAllowed,
  };

  const restrictions = {
    historicalImportBlocked:
      !historical.automaticHistoricalImportAllowed,

    newsletterAutomationBlocked:
      !historical.automaticNewsletterAllowed,

    documentaryExecutionBlocked:
      !documentary.productionActivationEnabled,

    documentaryPublicationBlocked:
      !documentary.readyForPublication,

    officialTradeRulingsBlocked:
      !trade.officialRulingsAllowed,

    automaticTradeStorageBlocked:
      !trade.automaticStorageAllowed,

    automaticActivationBlocked:
      !production.automaticActivationEnabled,
  };

  const allRestrictionsIntact =
    Object.values(restrictions).every(
      value => value === true
    );

  return {
    policy: FINAL_PRODUCTION_AUDIT_POLICY,

    status: allRestrictionsIntact
      ? "activation-blocked" as const
      : "policy-review-required" as const,

    mode: "readiness-audit-only" as const,

    currentSeason:
      documentary.currentSeason,

    authorizationFlags,

    restrictions,

    allRestrictionsIntact,

    groups,

    totalRequirements,

    verifiedRequirements: 0,

    pendingRequirements:
      totalRequirements,

    subsystemReports: {
      historical: production,

      trade: {
        status: trade.status,

        requirements:
          trade.requirements,

        verifiedRequirements:
          trade.verifiedRequirementCount,

        totalRequirements:
          trade.totalRequirements,

        productionActivationAllowed:
          trade.productionActivationAllowed,
      },

      documentary: {
        infrastructure:
          documentary.infrastructure,

        activationRequirements:
          documentary.activationRequirements,

        productionActivationEnabled:
          documentary.productionActivationEnabled,

        liveIntegrationVerified:
          documentary.liveIntegrationVerified,

        authorizedBudgetCents:
          documentary.executionPolicy
            .authorizedBudgetCents,
      },
    },

    evidencePersistenceImplemented: false,

    liveProviderHealthChecked: false,

    productionEnvironmentInspected: false,

    productionActivationAllowed: false,

    fullProductionReady: false,

    automaticPublicationAllowed: false,

    automaticSpendingAllowed: false,

    auditOperations: {
      yahooRequests: 0,
      aiRequests: 0,
      emailRequests: 0,
      narrationRequests: 0,
      renderingRequests: 0,
      databaseWrites: 0,
      storageWrites: 0,
      amountSpentCents: 0,
    },
  };
}