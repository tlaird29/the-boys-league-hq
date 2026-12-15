import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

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
  registerVerifiedNewsletter,
} from "./newsletter-schedule-registration";

import {
  parseTrustedNewsletterDraft,
} from "./newsletter-trusted-draft-loader";

import {
  getNewsletterDraftRevision,
} from "./newsletter-draft-revision";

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
    atomicReviewReceiptConnected: true,
    registrationRecoveryConnected: true,
  });

type PipelineStatus =
  | "blocked"
  | "existing"
  | "failed"
  | "review-failed"
  | "registration-failed"
  | "registered"
  | "uncertain";

export function matchesReviewedDraft(
  current: unknown,
  snapshot: unknown,
  evidence: NewsletterWeekEvidence
): boolean {

  const currentDraft =
    parseTrustedNewsletterDraft(
      current,
      evidence
    );

  const reviewedDraft =
    parseTrustedNewsletterDraft(
      snapshot,
      evidence
    );

  if (
    !currentDraft ||
    !reviewedDraft ||
    currentDraft.identity.draftId !==
      reviewedDraft.identity.draftId
  ) {
    return false;
  }

  function normalizedRevision(
    value: unknown
  ): string {
    const draft =
      value as Record<string, unknown>;

    return getNewsletterDraftRevision({
      id: draft.id,
      status: draft.status,
      sections: draft.sections,
      history: draft.history,
      updated_at: new Date(
        String(draft.updated_at)
      ).toISOString(),
    });
  }

  return normalizedRevision(current) ===
    normalizedRevision(snapshot);
}

export async function runNewsletterGenerationPipeline(
  client: SupabaseClient,
  dependencies: NewsletterPipelineDependencies,
  now = new Date()
) {

  let draftCreated = false;
  let generationAttempts = 0;

  const outcome = (
    status: PipelineStatus,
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

  const authorizationReference =
    process.env.NEWSLETTER_AUTHORIZATION_REFERENCE
      ?.trim();

  if (
    !authorization.processingAuthorized ||
    !authorization.deliveryAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !authorization.deliveryEnabled ||
    !readiness.ready ||
    !authorizationReference ||
    process.env.NEWSLETTER_SCHEDULED_DELIVERY
      !== "enabled" ||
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

    const input =
      await dependencies.loadVerifiedInput(
        evidence
      );

    if (
      !input ||
      input.year !== evidence.year ||
      input.week !== evidence.week ||
      !/^sha256:[a-f0-9]{64}$/.test(
        input.sourceReference
      ) ||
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
        "Article source does not match the current edition."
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
        "Source reference could not be verified."
      );
    }

    async function readCurrentDraft() {
      return client
        .from("weekly_newsletter_drafts")
        .select(
          "id,year,week,status,updated_at,sections,history"
        )
        .eq("year", evidence!.year)
        .eq("week", evidence!.week)
        .maybeSingle();
    }

    const existing = await readCurrentDraft();

    if (existing.error) {
      return outcome(
        "failed",
        "Existing edition lookup failed."
      );
    }

    if (!existing.data) {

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

      generationAttempts = generated.attempts;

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
          "Generated article structure is invalid."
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
          "Article failed independent factual review."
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
          "Source expired or changed during generation."
        );
      }

      const saved = await client.rpc(
        "save_reviewed_newsletter_draft",
        {
          p_season: evidence.year,
          p_week: evidence.week,

          p_delivery_date:
            evidence.scheduledEditionDate,

          p_source_reference:
            input.sourceReference,

          p_authorization_reference:
            authorizationReference,

          p_sections: generated.sections,
        }
      );

      if (saved.error) {
        return outcome(
          "uncertain",
          "Draft save could not be confirmed. Recover using the stored review receipt."
        );
      }

      draftCreated = saved.data === true;
    }

    // Both fresh generation and interrupted registration
    // must pass the same immutable review-receipt checks.

    const current =
      await readCurrentDraft();

    if (current.error) {
      return outcome(
        "failed",
        "Saved edition lookup failed."
      );
    }

    if (!current.data) {
      return outcome(
        "uncertain",
        "No saved edition could be confirmed."
      );
    }

    const receipt = await client
      .from("newsletter_generation_receipts")
      .select(
        "draft_id,draft_snapshot,source_reference," +
        "authorization_reference,scheduled_edition_date"
      )
      .eq("season", evidence.year)
      .eq("week", evidence.week)
      .maybeSingle();

    if (receipt.error) {
      return outcome(
        "registration-failed",
        "Factual review receipt could not be loaded."
      );
    }

    if (
      !receipt.data ||
      receipt.data.draft_id !== current.data.id ||
      receipt.data.source_reference !==
        input.sourceReference ||
      receipt.data.authorization_reference !==
        authorizationReference ||
      receipt.data.scheduled_edition_date !==
        evidence.scheduledEditionDate ||
      !matchesReviewedDraft(
        current.data,
        receipt.data.draft_snapshot,
        evidence
      )
    ) {
      return outcome(
        "existing",
        "Existing or edited edition preserved without automatic registration."
      );
    }

    const draft =
      parseTrustedNewsletterDraft(
        current.data,
        evidence
      );

    if (!draft) {
      return outcome(
        "existing",
        "Existing edition is not eligible for registration."
      );
    }

    const execution = await client
      .from("newsletter_execution_records")
      .select(
        "draft_id,revision,source_reference," +
        "delivery_status,scheduled_delivery_date," +
        "source_verified,scoring_final,article_validated"
      )
      .eq("season", evidence.year)
      .eq("week", evidence.week)
      .eq(
        "scheduled_delivery_date",
        evidence.scheduledEditionDate
      )
      .maybeSingle();

    if (execution.error) {
      return outcome(
        "registration-failed",
        "Delivery execution lookup failed."
      );
    }

    if (execution.data) {
      const record = execution.data;

      if (
        record.draft_id !== draft.identity.draftId ||
        record.revision !== draft.identity.revision ||
        record.source_reference !== input.sourceReference ||
        record.source_verified !== true ||
        record.scoring_final !== true ||
        record.article_validated !== true
      ) {
        return outcome(
          "registration-failed",
          "Stored execution differs from the reviewed revision."
        );
      }

      if (record.delivery_status !== "pending") {
        return outcome(
          "existing",
          "Previously processed delivery was preserved."
        );
      }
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
        "Source verification expired before registration."
      );
    }

    const registration =
      await registerVerifiedNewsletter(
        client,
        {
          identity: draft.identity,

          sourceReference:
            input.sourceReference,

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
        "Reviewed draft preserved for same-day registration recovery."
      );
    }

    return outcome(
      "registered",
      draftCreated
        ? "New fact-checked edition registered."
        : "Existing reviewed edition registration recovered."
    );

  } catch {

    return outcome(
      "uncertain",
      "Check stored execution before retrying."
    );
  }
}