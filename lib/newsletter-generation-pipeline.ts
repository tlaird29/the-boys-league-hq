
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  getNewsletterGenerationReadiness,
  generateVerifiedSourceArticle,
} from "./newsletter-generation-service";

import {
  readNewsletterWeekEvidence,
} from "./newsletter-week-evidence-reader";

import {
  verifyNewsletterSourceReference,
} from "./newsletter-source-reference";

import {
  saveGeneratedNewsletterDraft,
} from "./newsletter-generated-draft-store";

import {
  registerVerifiedNewsletter,
} from "./newsletter-schedule-registration";

import {
  newsletterDeliveryWindow,
} from "./newsletter-scheduled-selection";

import {
  validArticleSections,
  type ArticleGenerationInput,
  type ArticleSection,
} from "./newsletter-article-generation";

import type {
  NewsletterWeekEvidence,
} from "./newsletter-forward-only";

export type VerifiedNewsletterInput = {
  year: number;
  week: number;
  sourceReference: string;
  articleInput: ArticleGenerationInput;
};

export type NewsletterPipelineDependencies = {
  loadVerifiedInput: (
    evidence: NewsletterWeekEvidence
  ) => Promise<VerifiedNewsletterInput | null>;

  reviewArticle: (
    sections: ArticleSection[],
    input: VerifiedNewsletterInput
  ) => Promise<boolean>;
};

export const NEWSLETTER_GENERATION_PIPELINE_POLICY =
  Object.freeze({
    historicalBackfillEnabled: false,
    missedEditionBackfillEnabled: false,
    overwriteExistingEditions: false,
    commissionerApprovalRequired: true,
    automaticPublicationEnabled: false,
    trustedSourceIntegrationVerified: false,
    sourceReferenceVerificationConnected: true,
  });

export async function runNewsletterGenerationPipeline(
  client: SupabaseClient,
  dependencies: NewsletterPipelineDependencies,
  now = new Date()
) {
  let draftCreated = false;
  let generationAttempts = 0;

  const outcome = (
    status:
      | "blocked"
      | "existing"
      | "failed"
      | "review-failed"
      | "registration-failed"
      | "registered"
      | "uncertain",
    reason: string
  ) => ({
    status,
    reason,
    draftCreated,
    generationAttempts,
    registered: status === "registered",
    published: false as const,
    commissionerApprovalRequired: true as const,
  });

  const authorization =
    getNewsletterAuthorization();

  const readiness =
    getNewsletterGenerationReadiness();

  if (
    !authorization.deliveryAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !readiness.ready ||
    !newsletterDeliveryWindow(now) ||
    !NEWSLETTER_GENERATION_PIPELINE_POLICY
      .trustedSourceIntegrationVerified
  ) {
    return outcome(
      "blocked",
      "Newsletter generation is not activated."
    );
  }

  try {
    const evidence =
      await readNewsletterWeekEvidence(
        client,
        now
      );

    if (!evidence) {
      return outcome(
        "blocked",
        "Verified current-week evidence is unavailable."
      );
    }

    const existing =
      await client
        .from("weekly_newsletter_drafts")
        .select("id")
        .eq("year", evidence.year)
        .eq("week", evidence.week)
        .maybeSingle();

    if (existing.error) {
      return outcome(
        "failed",
        "Existing edition lookup failed."
      );
    }

    if (existing.data) {
      return outcome(
        "existing",
        "The existing edition was preserved."
      );
    }

    const input =
      await dependencies.loadVerifiedInput(
        evidence
      );

    if (
      !input ||
      input.year !== evidence.year ||
      input.week !== evidence.week ||
      typeof input.sourceReference !== "string" ||
      !input.sourceReference.trim() ||
      input.sourceReference.length > 200 ||
      input.articleInput.historical.mode !==
        "production" ||
      input.articleInput.historical.matchups.length !== 5 ||
      !input.articleInput.historical.matchups.every(
        matchup =>
          matchup.season === evidence.year &&
          matchup.week === evidence.week
      )
    ) {
      return outcome(
        "blocked",
        "The article source does not match the eligible edition."
      );
    }

    const sourceVerified =
      await verifyNewsletterSourceReference(
        client,
        evidence,
        input.sourceReference,
        now
      );

    if (!sourceVerified) {
      return outcome(
        "blocked",
        "The article source reference could not be verified."
      );
    }

    const generated =
      await generateVerifiedSourceArticle(
        input.articleInput,
        {
          requested: {
            year: evidence.year,
            week: evidence.week,
          },
          evidence,
        }
      );

    generationAttempts =
      generated.attempts;

    if (generated.status !== "ready") {
      return outcome(
        generated.status,
        generated.reason
      );
    }

    if (
      !validArticleSections(
        generated.sections
      )
    ) {
      return outcome(
        "review-failed",
        "The generated article structure is invalid."
      );
    }

    const reviewed =
      await dependencies.reviewArticle(
        generated.sections,
        input
      );

    if (reviewed !== true) {
      return outcome(
        "review-failed",
        "The article did not pass independent factual review."
      );
    }

    const confirmedSource =
      await verifyNewsletterSourceReference(
        client,
        evidence,
        input.sourceReference,
        new Date()
      );

    if (!confirmedSource) {
      return outcome(
        "blocked",
        "Source verification expired or changed during generation."
      );
    }

    const saved =
      await saveGeneratedNewsletterDraft(
        client,
        evidence,
        generated.sections,
        new Date()
      );

    if (
      saved.status !== "created" ||
      !saved.identity
    ) {
      return outcome(
        saved.status === "existing"
          ? "existing"
          : saved.status === "uncertain"
            ? "uncertain"
            : "failed",
        "A new verified draft could not be confirmed."
      );
    }

    draftCreated = true;

    const registration =
      await registerVerifiedNewsletter(
        client,
        {
          identity: saved.identity,
          sourceReference: input.sourceReference,
          sourceVerified: true,
          scoringFinal: true,
          articleValidated: true,
          deliveryDate:
            evidence.scheduledEditionDate,
        }
      );

    if (!registration.registered) {
      return outcome(
        "registration-failed",
        "The draft was preserved, but delivery registration was not confirmed."
      );
    }

    return outcome(
      "registered",
      "The new edition is saved and registered for commissioner delivery."
    );

  } catch {
    return outcome(
      "uncertain",
      "Review execution status before retrying."
    );
  }
}
