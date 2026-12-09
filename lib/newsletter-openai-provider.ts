
import "server-only";

import type {
  ArticleCompletion,
} from "./newsletter-article-generation";

export const NEWSLETTER_REQUEST_POLICY =
  Object.freeze({
    totalBudgetMs: 48000,
    maximumRequestMs: 23000,
    minimumRemainingMs: 3000,
    maximumOutputTokens: 6000,
  });

export function createNewsletterOpenAIProvider(
  apiKey: string,
  model =
    process.env.NEWSLETTER_MODEL ||
    "gpt-4.1-mini"
): ArticleCompletion {

  if (!apiKey.trim()) {
    throw new Error(
      "Newsletter API key is missing."
    );
  }

  const startedAt = Date.now();

  return async request => {

    const elapsed =
      Date.now() - startedAt;

    const remaining =
      NEWSLETTER_REQUEST_POLICY.totalBudgetMs -
      elapsed;

    if (
      remaining <
      NEWSLETTER_REQUEST_POLICY.minimumRemainingMs
    ) {
      throw new Error(
        "Newsletter execution budget exhausted."
      );
    }

    const timeout = Math.min(
      remaining,
      NEWSLETTER_REQUEST_POLICY.maximumRequestMs
    );

    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          model,

          temperature: 0.9,

          max_completion_tokens:
            NEWSLETTER_REQUEST_POLICY
              .maximumOutputTokens,

          response_format: {
            type: "json_object",
          },

          messages: [
            {
              role: "system",
              content:
                request.instructions,
            },
            {
              role: "user",
              content:
                request.content,
            },
          ],
        }),

        cache: "no-store",

        signal:
          AbortSignal.timeout(timeout),
      }
    );

    if (!response.ok) {

      console.error(
        "Newsletter generation provider failed:",
        response.status
      );

      throw new Error(
        `Newsletter provider returned ${response.status}.`
      );
    }

    const completion =
      await response.json();

    const choice =
      completion?.choices?.[0];

    if (
      choice?.finish_reason !== "stop"
    ) {
      throw new Error(
        "Newsletter completion was interrupted."
      );
    }

    const content =
      choice?.message?.content;

    if (
      typeof content !== "string" ||
      !content.trim()
    ) {
      throw new Error(
        "Newsletter provider returned no article."
      );
    }

    return content;
  };
}
