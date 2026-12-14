
import "server-only";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  generateNewsletterArticle,
  type ArticleGenerationInput,
  type ArticleGenerationResult,
} from "./newsletter-article-generation";

import {
  createNewsletterOpenAIProvider,
} from "./newsletter-openai-provider";

import {
  evaluateForwardOnlyNewsletter,
  readNewsletterActivation,
  type NewsletterWeek,
  type NewsletterWeekEvidence,
} from "./newsletter-forward-only";

export function getNewsletterGenerationReadiness() {
  const authorization =
    getNewsletterAuthorization();

  const activation =
    readNewsletterActivation();

  const requirements = [
    {
      id: "processing-authorization",
      passed:
        authorization.processingAuthorized,
    },
    {
      id: "verified-draft-integration",
      passed:
        authorization.verifiedDraftIntegration,
    },
    {
      id: "regeneration-authorization",
      passed:
        authorization.regenerationEnabled,
    },
    {
      id: "generation-configuration",
      passed:
        process.env.NEWSLETTER_GENERATION
          === "enabled",
    },
    {
      id: "provider-configuration",
      passed:
        Boolean(
          process.env.OPENAI_API_KEY?.trim()
        ),
    },
    {
      id: "forward-only-activation-cutoff",
      passed:
        activation !== null &&
        Date.parse(activation.activatedAt)
          <= Date.now(),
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
        .map(requirement => requirement.id),
    automaticPublicationEnabled: false,
    commissionerApprovalRequired: true,
    independentFactualReviewRequired: true,
    historicalBackfillEnabled: false,
    missedEditionBackfillEnabled: false,
  };
}

export type ForwardNewsletterGenerationContext = {
  requested: NewsletterWeek;
  evidence: NewsletterWeekEvidence;
};

export async function generateVerifiedSourceArticle(
  input: ArticleGenerationInput,
  context?: ForwardNewsletterGenerationContext
): Promise<ArticleGenerationResult> {

  const readiness =
    getNewsletterGenerationReadiness();

  if (!readiness.ready) {
    return {
      status: "blocked",
      attempts: 0,
      reason:
        "Newsletter generation is not activated.",
    };
  }

  if (!context) {
    return {
      status: "blocked",
      attempts: 0,
      reason:
        "Verified current-week context is required.",
    };
  }

  const eligibility =
    evaluateForwardOnlyNewsletter({
      requested: context.requested,
      activation: readNewsletterActivation(),
      evidence: context.evidence,
      now: new Date(),
    });

  if (!eligibility.allowed) {
    return {
      status: "blocked",
      attempts: 0,
      reason: eligibility.reason,
    };
  }

  try {
    const provider =
      createNewsletterOpenAIProvider(
        process.env.OPENAI_API_KEY!
      );

    return await generateNewsletterArticle(
      input,
      provider
    );

  } catch {
    return {
      status: "failed",
      attempts: 0,
      reason:
        "Newsletter generation service failed.",
    };
  }
}
