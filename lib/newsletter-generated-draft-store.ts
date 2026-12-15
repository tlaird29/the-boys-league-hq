
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  validArticleSections,
  type ArticleSection,
} from "./newsletter-article-generation";

import {
  evaluateForwardOnlyNewsletter,
  readNewsletterActivation,
  type NewsletterWeekEvidence,
} from "./newsletter-forward-only";

import {
  parseTrustedNewsletterDraft,
} from "./newsletter-trusted-draft-loader";

import type {
  NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

export type GeneratedDraftResult = {
  status:
    | "created"
    | "existing"
    | "blocked"
    | "invalid"
    | "failed"
    | "uncertain";

  identity: NewsletterDeliveryIdentity | null;
};

export async function saveGeneratedNewsletterDraft(
  client: SupabaseClient,
  evidence: NewsletterWeekEvidence,
  sections: ArticleSection[],
  now = new Date()
): Promise<GeneratedDraftResult> {
  const outcome = (
    status: GeneratedDraftResult["status"],
    identity: NewsletterDeliveryIdentity | null = null
  ): GeneratedDraftResult => ({
    status,
    identity,
  });

  const authorization =
    getNewsletterAuthorization();

  if (
    !authorization.processingAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !authorization.regenerationEnabled ||
    process.env.NEWSLETTER_GENERATION !== "enabled"
  ) {
    return outcome("blocked");
  }

  const eligibility =
    evaluateForwardOnlyNewsletter({
      requested: evidence,
      activation: readNewsletterActivation(),
      evidence,
      now,
    });

  if (!eligibility.allowed) {
    return outcome("blocked");
  }

  if (!validArticleSections(sections)) {
    return outcome("invalid");
  }

  let writeAttempted = false;

  try {
    const existing =
      await client
        .from("weekly_newsletter_drafts")
        .select("id")
        .eq("year", evidence.year)
        .eq("week", evidence.week)
        .maybeSingle();

    if (existing.error) {
      return outcome("failed");
    }

    // Never overwrite a manually created,
    // previously generated or published edition.
    if (existing.data) {
      return outcome("existing");
    }

    writeAttempted = true;

    const saved =
      await client
        .from("weekly_newsletter_drafts")
        .insert({
          year: evidence.year,
          week: evidence.week,
          status: "draft",
          sections,
          history: [],
          updated_at: now.toISOString(),
        })
        .select(
          "id,year,week,status,updated_at,sections,history"
        )
        .single();

    if (saved.error?.code === "23505") {
      return outcome("existing");
    }

    if (saved.error || !saved.data) {
      return outcome("uncertain");
    }

    const draft =
      parseTrustedNewsletterDraft(
        saved.data,
        evidence
      );

    if (!draft) {
      return outcome("uncertain");
    }

    return outcome(
      "created",
      draft.identity
    );

  } catch {
    return outcome(
      writeAttempted
        ? "uncertain"
        : "failed"
    );
  }
}
