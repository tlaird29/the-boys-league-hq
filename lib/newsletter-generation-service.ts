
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

export function getNewsletterGenerationReadiness() {

  const authorization =
    getNewsletterAuthorization();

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

    automaticPublicationEnabled: false,
    commissionerApprovalRequired: true,
    independentFactualReviewRequired: true,
  };
}

export async function generateVerifiedSourceArticle(
  input: ArticleGenerationInput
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
