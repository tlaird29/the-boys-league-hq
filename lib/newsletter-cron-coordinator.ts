import "server-only";

import { db } from "./yahoo";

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
  runNewsletterGenerationPipeline,
  NEWSLETTER_GENERATION_PIPELINE_POLICY,
} from "./newsletter-generation-pipeline";

import {
  loadVerifiedNewsletterInput,
} from "./newsletter-verified-source-loader";

import {
  reviewVerifiedNewsletterArticle,
} from "./newsletter-factual-review-service";

import {
  NEWSLETTER_WEEK_EVIDENCE_POLICY,
} from "./newsletter-week-evidence-reader";

import {
  getNewsletterDeliveryServiceReadiness,
} from "./newsletter-delivery-service";

import {
  getNewsletterEvidenceWriterReadiness,
  writeCurrentNewsletterWeekEvidence,
} from "./newsletter-week-evidence-writer";

import {
  newsletterDeliveryWindow,
} from "./newsletter-scheduled-selection";

export const NEWSLETTER_CRON_POLICY =
  Object.freeze({
    version: "2.1.0",

    timezone: "America/Boise",

    weekday: "Wednesday",

    productionExecutionVerified: false,

    trustedGenerationConnected: true,

    trustedSourceWriterConnected: true,

    independentFactualReviewConnected: true,

    registrationRecoveryConnected: true,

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

  const delivery =
    getNewsletterDeliveryServiceReadiness();

  const writer =
    getNewsletterEvidenceWriterReadiness();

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
      id: "delivery-readiness",
      passed: delivery.ready,
    },
    {
      id: "trusted-generation-connection",
      passed:
        NEWSLETTER_CRON_POLICY
          .trustedGenerationConnected,
    },
    {
      id: "source-writer-connection",
      passed:
        NEWSLETTER_CRON_POLICY
          .trustedSourceWriterConnected,
    },
    {
      id: "source-writer-readiness",
      passed: writer.ready,
    },
    {
      id: "trusted-source-verification",
      passed:
        NEWSLETTER_GENERATION_PIPELINE_POLICY
          .trustedSourceIntegrationVerified,
    },
    {
      id: "trusted-evidence-writer",
      passed:
        NEWSLETTER_WEEK_EVIDENCE_POLICY
          .trustedEvidenceWriterVerified,
    },
    {
      id: "production-execution-verification",
      passed:
        NEWSLETTER_CRON_POLICY
          .productionExecutionVerified,
    },
    {
      id: "authorization-reference",
      passed:
        Boolean(
          process.env
            .NEWSLETTER_AUTHORIZATION_REFERENCE
            ?.trim()
        ),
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

  const base = {
    readiness,
    newsletterPublished: false,
    commissionerApprovalRequired: true,
  };

  if (!readiness.ready) {

    return {
      ...base,

      status: "blocked" as const,

      source: null,
      generation: null,
      execution: null,

      yahooRequests: 0,
      providerRequests: 0,
      emailsAccepted: 0,
    };
  }

  try {

    const client = db();

    const source =
      await writeCurrentNewsletterWeekEvidence(
        client,
        now
      );

    if (
      source.status !== "ready" ||
      !source.evidence
    ) {

      return {
        ...base,

        status:
          source.status === "failed" ||
          source.status === "conflict"
            ? "failed" as const
            : "blocked" as const,

        source,
        generation: null,
        execution: null,

        yahooRequests:
          source.requestCount,

        providerRequests: 0,
        emailsAccepted: 0,
      };
    }

    const generationTime = new Date();

    if (
      !newsletterDeliveryWindow(
        generationTime
      )
    ) {

      return {
        ...base,

        status: "outside-window" as const,

        source,
        generation: null,
        execution: null,

        yahooRequests:
          source.requestCount,

        providerRequests: 0,
        emailsAccepted: 0,
      };
    }

    const generation =
      await runNewsletterGenerationPipeline(
        client,
        {
          loadVerifiedInput:
            evidence =>
              loadVerifiedNewsletterInput(
                client,
                evidence,
                new Date()
              ),

          reviewArticle:
            reviewVerifiedNewsletterArticle,
        },
        generationTime
      );

    if (!generation.registered) {

      return {
        ...base,

        status: generation.status,

        source,
        generation,
        execution: null,

        yahooRequests:
          source.requestCount,

        providerRequests: 0,
        emailsAccepted: 0,
      };
    }

    const deliveryTime = new Date();

    if (
      !newsletterDeliveryWindow(
        deliveryTime
      )
    ) {

      return {
        ...base,

        status: "outside-window" as const,

        source,
        generation,
        execution: null,

        yahooRequests:
          source.requestCount,

        providerRequests: 0,
        emailsAccepted: 0,
      };
    }

    const execution =
      await runWeeklyNewsletterAutomation(
        deliveryTime
      );

    return {
      ...base,

      status: execution.status,

      source,
      generation,
      execution,

      yahooRequests:
        source.requestCount,

      providerRequests:
        execution.providerRequests,

      emailsAccepted:
        execution.emailsAccepted,
    };

  } catch {

    return {
      ...base,

      status: "failed" as const,

      source: null,
      generation: null,
      execution: null,

      yahooRequests: null,
      providerRequests: null,
      emailsAccepted: null,
    };
  }
}