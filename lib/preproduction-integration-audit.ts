import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  assessBltiProductionReadiness,
} from "./blti-production-readiness";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  NEWSLETTER_GENERATION_PIPELINE_POLICY,
} from "./newsletter-generation-pipeline";

import {
  NEWSLETTER_CRON_POLICY,
  getNewsletterCronReadiness,
} from "./newsletter-cron-coordinator";

import {
  DOCUMENTARY_PRODUCTION_WORKER_POLICY,
  getDocumentaryProductionWorkerReadiness,
} from "./documentary-production-worker";

import {
  DOCUMENTARY_PRIVATE_STORAGE_POLICY,
  getDocumentaryPrivateStorageReadiness,
} from "./documentary-private-storage-service";

import {
  SEASON_VIDEO_SERVICE_POLICY,
  getSeasonVideoServiceReadiness,
} from "./season-video-review-service";

import {
  COMMISSIONER_NOTIFICATION_POLICY,
  getCommissionerNotificationReadiness,
} from "./commissioner-approval-notifications";

import {
  COMMISSIONER_APPROVAL_POLICY,
} from "./commissioner-approval-schedule";

import {
  getCommissionerMaintenanceStatus,
} from "./commissioner-maintenance-service";

export const PREPRODUCTION_INTEGRATION_AUDIT_POLICY =
  Object.freeze({
    version: "1.0.0",

    commissionerOnly: true,

    readOnly: true,

    automaticActivationEnabled: false,

    automaticPublicationEnabled: false,

    automaticSpendingEnabled: false,

    historicalNewsletterBackfillEnabled: false,

    missedNewsletterBackfillEnabled: false,

    commissionerApprovalRequired: true,
  });

type IntegrationCheck = {
  id: string;
  name: string;
  implemented: boolean;
  productionVerified: boolean;
  blockers: string[];
};

export function getPreproductionIntegrationAudit(
  now = new Date()
) {
  const historical =
    getHistoricalAccessPolicy();

  const trade =
    assessBltiProductionReadiness();

  const authorization =
    getNewsletterAuthorization();

  const newsletter =
    getNewsletterCronReadiness(now);

  const documentary =
    getDocumentaryProductionWorkerReadiness();

  const storage =
    getDocumentaryPrivateStorageReadiness();

  const review =
    getSeasonVideoServiceReadiness();

  const notifications =
    getCommissionerNotificationReadiness();

  const maintenance =
    getCommissionerMaintenanceStatus();

  const pipeline =
    NEWSLETTER_GENERATION_PIPELINE_POLICY;

  const cron =
    NEWSLETTER_CRON_POLICY;

  const worker =
    DOCUMENTARY_PRODUCTION_WORKER_POLICY;

  const checks: IntegrationCheck[] = [
    {
      id: "newsletter-source-integration",

      name:
        "Trusted weekly newsletter source",

      implemented:
        pipeline.sourceReferenceVerificationConnected &&
        cron.trustedSourceWriterConnected,

      productionVerified: false,

      blockers: [
        "Authorized live Yahoo weekly data must be verified.",
        "Complete statistical week and source provenance must be confirmed.",
      ],
    },

    {
      id: "newsletter-factual-review",

      name:
        "Independent factual review and atomic draft registration",

      implemented:
        cron.independentFactualReviewConnected &&
        pipeline.atomicReviewReceiptConnected &&
        pipeline.registrationRecoveryConnected,

      productionVerified: false,

      blockers: [
        "Live generated draft provenance requires end-to-end testing.",
        "Review rejection and interrupted registration recovery require production verification.",
      ],
    },

    {
      id: "newsletter-wednesday",

      name:
        "Wednesday newsletter automation",

      implemented:
        cron.trustedGenerationConnected &&
        cron.registrationRecoveryConnected,

      productionVerified: false,

      blockers: [
        ...newsletter.blockers,
      ],
    },

    {
      id: "documentary-rendering",

      name:
        "Documentary rendering and media inspection",

      implemented:
        worker.rendererConnected &&
        worker.independentInspectionConnected,

      productionVerified: false,

      blockers: [
        ...documentary.blockers,
        "Completed-season archive evidence and rendering inputs require end-to-end verification.",
        "Independent documentary factual-review provider requires integration.",
        "Production narration, graphics and rendering worker hosting must be verified.",
      ],
    },

    {
      id: "documentary-private-storage",

      name:
        "Private verified documentary storage",

      implemented:
        worker.privateStorageConnected &&
        worker.atomicApprovalRegistrationConnected &&
        DOCUMENTARY_PRIVATE_STORAGE_POLICY
          .immutableUpload &&
        DOCUMENTARY_PRIVATE_STORAGE_POLICY
          .readBackVerificationRequired,

      productionVerified: false,

      blockers: [
        ...storage.blockers,
        "Live bucket privacy and signed playback require verification.",
      ],
    },

    {
      id: "commissioner-final-review",

      name:
        "Revision-specific final commissioner approval",

      implemented:
        SEASON_VIDEO_SERVICE_POLICY
          .atomicReviewRegistrationImplemented &&
        SEASON_VIDEO_SERVICE_POLICY
          .revisionSpecificApprovalImplemented &&
        SEASON_VIDEO_SERVICE_POLICY
          .commissionerQueueIntegrationImplemented,

      productionVerified: false,

      blockers: [
        ...review.blockers,
        "Authenticated commissioner review must be tested against a genuine verified revision.",
      ],
    },

    {
      id: "commissioner-notifications",

      name:
        "Commissioner approval notices and reminders",

      implemented:
        maintenance
          .scheduledReadinessEndpointImplemented,

      productionVerified: false,

      blockers: [
        ...notifications.blockers,
        "Annual-award approval queue registration must be completed and verified.",
        "Email acceptance, duplicate prevention and reconciliation require live verification.",
      ],
    },

    {
      id: "annual-rollover",

      name:
        "Annual season rollover",

      implemented:
        maintenance.rollover.planningImplemented &&
        !maintenance.rollover.carryForwardPlayerGrades &&
        maintenance.rollover.preserveHistoricalRecords,

      productionVerified: false,

      blockers: [
        "Trusted season discovery and registry transitions require integration.",
        "New-season data consumers require verification.",
      ],
    },

    {
      id: "historical-production",

      name:
        "Authorized historical records and archives",

      implemented: true,

      productionVerified: false,

      blockers: [
        "Written Yahoo authorization must permit storage and distribution.",
        "Historical source completeness and archive publication require verification.",
        "Production migrations, readers and recovery must be tested.",
      ],
    },

    {
      id: "trade-production",

      name:
        "BLTI production activation",

      implemented: true,

      productionVerified: false,

      blockers: [
        "Current-season player values, availability and official league scoring require live verification.",
        "Production snapshot refresh, storage and recovery require verification.",
      ],
    },
  ];

  const restrictions = {
    historicalImportBlocked:
      !historical.automaticHistoricalImportAllowed,

    historicalPublicationBlocked:
      !historical.historicalRecordPublicationAllowed,

    newsletterProcessingBlocked:
      !authorization.processingAuthorized,

    newsletterDeliveryBlocked:
      !authorization.deliveryEnabled,

    newsletterPublicationBlocked:
      !authorization.publicationEnabled,

    newsletterCronBlocked:
      !newsletter.ready,

    newsletterBackfillBlocked:
      !pipeline.historicalBackfillEnabled &&
      !pipeline.missedEditionBackfillEnabled &&
      !cron.historicalBackfillEnabled &&
      !cron.missedEditionBackfillEnabled &&
      !worker.historicalNewsletterBackfillEnabled,

    newsletterOverwriteBlocked:
      !pipeline.overwriteExistingEditions,

    newsletterApprovalRequired:
      pipeline.commissionerApprovalRequired &&
      cron.commissionerApprovalRequired &&
      !pipeline.automaticPublicationEnabled &&
      !cron.automaticPublicationWithoutApproval,

    documentaryProductionBlocked:
      !historical.documentaryProductionAllowed &&
      !documentary.ready,

    documentaryUploadBlocked:
      !storage.ready,

    documentaryRegistrationBlocked:
      !review.registrationEnabled,

    documentaryApprovalBlocked:
      !review.approvalEnabled,

    documentaryPublicationBlocked:
      !historical.documentaryPublicationAllowed &&
      !review.publicationEnabled &&
      !worker.automaticPublicationEnabled,

    documentaryApprovalRequired:
      worker.commissionerFinalApprovalRequired &&
      !worker.automaticApprovalEnabled,

    privateStorageProtected:
      !DOCUMENTARY_PRIVATE_STORAGE_POLICY
        .publicBucketAllowed,

    automaticNotificationBlocked:
      !notifications.ready &&
      !COMMISSIONER_NOTIFICATION_POLICY
        .automaticDeliveryEnabled,

    commissionerOnly:
      COMMISSIONER_APPROVAL_POLICY
        .commissionerOnly &&
      COMMISSIONER_NOTIFICATION_POLICY
        .commissionerOnly,

    automaticApprovalBlocked:
      !COMMISSIONER_APPROVAL_POLICY
        .automaticApprovalEnabled,

    annualRolloverBlocked:
      !maintenance.rollover
        .automaticExecutionEnabled,

    previousYearGradesReset:
      !maintenance.rollover
        .carryForwardPlayerGrades,

    officialTradeRulingsBlocked:
      !trade.officialRulingsAllowed,

    automaticTradeStorageBlocked:
      !trade.automaticStorageAllowed,

    tradeActivationBlocked:
      !trade.productionActivationAllowed,
  };

  const restrictionsIntact =
    Object.values(restrictions).every(
      value => value === true
    );

  return {
    policy:
      PREPRODUCTION_INTEGRATION_AUDIT_POLICY,

    status:
      restrictionsIntact
        ? "activation-blocked"
        : "policy-review-required",

    mode: "readiness-audit-only",

    checks,

    totalIntegrationGroups:
      checks.length,

    implementedIntegrationGroups:
      checks.filter(
        check => check.implemented
      ).length,

    productionVerifiedIntegrationGroups:
      checks.filter(
        check => check.productionVerified
      ).length,

    restrictions,

    restrictionsIntact,

    outstandingActivationRequirements: [
      "Written authorization matching intended Yahoo usage.",
      "Verify production database migrations and access permissions.",
      "Verify trusted live data collection and factual review.",
      "Verify annual-award approval registration and annual rollover.",
      "Verify completed-season documentary evidence, provider integration and rendering.",
      "Verify private storage, commissioner review and approved publication.",
      "Verify email delivery and scheduler execution.",
      "Verify current BLTI production values and recovery.",
      "Verify production backups, dependency security and rollback procedures.",
      "Obtain explicit commissioner approval for activation and any spending.",
    ],

    productionActivationAllowed: false,

    automaticPublicationAllowed: false,

    automaticSpendingAllowed: false,

    historicalNewsletterJobs: 0,

    liveProviderHealthChecked: false,

    liveDatabaseInspected: false,

    liveStorageInspected: false,

    auditOperations: {
      yahooRequests: 0,
      aiRequests: 0,
      emailRequests: 0,
      databaseWrites: 0,
      storageWrites: 0,
      renderingRequests: 0,
      narrationRequests: 0,
      amountSpentCents: 0,
    },
  };
}