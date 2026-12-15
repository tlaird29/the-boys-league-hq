
import "server-only";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  getNewsletterGenerationReadiness,
} from "./newsletter-generation-service";

import {
  createNewsletterOpenAIProvider,
} from "./newsletter-openai-provider";

import {
  buildNewsletterGenerationContext,
} from "./newsletter-historical-adapters";

import {
  reviewNewsletterFacts,
} from "./newsletter-factual-review";

import type {
  ArticleSection,
} from "./newsletter-article-generation";

import type {
  VerifiedNewsletterInput,
} from "./newsletter-generation-pipeline";

export async function reviewVerifiedNewsletterArticle(
  sections: ArticleSection[],
  input: VerifiedNewsletterInput
): Promise<boolean> {
  const authorization =
    getNewsletterAuthorization();

  const readiness =
    getNewsletterGenerationReadiness();

  const apiKey =
    process.env.OPENAI_API_KEY?.trim();

  if (
    !authorization.processingAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !readiness.ready ||
    !apiKey ||
    process.env.NEWSLETTER_GENERATION !== "enabled" ||
    input.articleInput.historical.mode !== "production"
  ) {
    return false;
  }

  try {
    const context =
      buildNewsletterGenerationContext(
        input.articleInput.historical
      );

    if (context.status === "blocked") {
      return false;
    }

    const provider =
      createNewsletterOpenAIProvider(
        apiKey
      );

    const result =
      await reviewNewsletterFacts(
        sections,
        {
          year: input.year,
          week: input.week,
          sourceReference:
            input.sourceReference,
          weeklyFacts:
            input.articleInput.weeklyFacts,
          historicalContext:
            context.historicalContext.matchups,
        },
        provider
      );

    return result.status === "passed";

  } catch {
    return false;
  }
}
