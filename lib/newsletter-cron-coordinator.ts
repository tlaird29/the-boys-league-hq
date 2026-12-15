
import "server-only";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  runWeeklyNewsletterAutomation,
} from "./newsletter-weekly-automation";

import {
  getNewsletterGenerationReadiness,
} from "./newsletter-generation-service";

import {
  newsletterDeliveryWindow,
} from "./newsletter-scheduled-selection";

export const NEWSLETTER_CRON_POLICY =
  Object.freeze({
    version: "1.0.0",
    timezone: "America/Boise",
    weekday: "Wednesday",
    productionExecutionVerified: false,
    trustedGenerationConnected: false,
    historicalBackfillEnabled: false,
    missedEditionBackfillEnabled: false,
    commissionerApprovalRequired: true,
    automaticPublicationWithoutApproval: false,
  });

export function getNewsletterCronReadiness(
  now = new Date()
) {
  const authorization =
    getNewsletterAuthorization();

  const generation =
    getNewsletterGenerationReadiness();

  const requirements = [
    {
      id: "processing-authorization",
      passed:
        authorization.processingAuthorized,
    },
    {
      id: "delivery-authorization",
      passed:
        authorization.deliveryAuthorized,
    },
    {
      id: "verified-draft-integration",
      passed:
        authorization.verifiedDraftIntegration,
    },
    {
      id: "generation-readiness",
      passed: generation.ready,
    },
    {
      id: "trusted-generation-connection",
      passed:
        NEWSLETTER_CRON_POLICY
          .trustedGenerationConnected,
    },
    {
      id: "production-execution-verification",
      passed:
        NEWSLETTER_CRON_POLICY
          .productionExecutionVerified,
    },
    {
      id: "scheduled-delivery-configuration",
      passed:
        process.env.NEWSLETTER_SCHEDULED_DELIVERY
          === "enabled",
    },
    {
      id: "weekly-execution-configuration",
      passed:
        process.env.NEWSLETTER_WEEKLY_EXECUTION
          === "enabled",
    },
    {
      id: "wednesday-delivery-window",
      passed:
        newsletterDeliveryWindow(now),
    },
  ];

  return {
    ready:
      requirements.every(
        requirement => requirement.passed
      ),

    requirements,

    blockers:
      requirements
        .filter(
          requirement => !requirement.passed
        )
        .map(
          requirement => requirement.id
        ),

    commissionerApprovalRequired: true,

    historicalBackfillEnabled: false,

    missedEditionBackfillEnabled: false,

    automaticPublicationWithoutApproval: false,
  };
}

export async function runNewsletterCron(
  now = new Date()
) {
  const readiness =
    getNewsletterCronReadiness(now);

  if (!readiness.ready) {
    return {
      status: "blocked" as const,

      readiness,

      execution: null,

      providerRequests: 0,

      emailsAccepted: 0,

      newsletterPublished: false,

      commissionerApprovalRequired: true,
    };
  }

  const execution =
    await runWeeklyNewsletterAutomation(now);

  return {
    status: execution.status,

    readiness,

    execution,

    providerRequests:
      execution.providerRequests,

    emailsAccepted:
      execution.emailsAccepted,

    newsletterPublished: false,

    commissionerApprovalRequired: true,
  };
}
