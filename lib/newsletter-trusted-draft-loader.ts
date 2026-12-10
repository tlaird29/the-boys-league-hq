
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  getNewsletterDraftRevision,
} from "./newsletter-draft-revision";

import {
  validNewsletterDeliveryIdentity,
  sameNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  validArticleSections,
} from "./newsletter-article-generation";

import {
  createNewsletterExecutionStore,
} from "./newsletter-execution-store";

import {
  buildStoredNewsletterEvidence,
} from "./newsletter-stored-execution-evidence";

import type {
  SavedNewsletterDraft,
} from "./newsletter-delivery-adapter";

export type NewsletterDraftSelection = {
  year: number;
  week: number;
};

export function validNewsletterDraftSelection(
  selection: NewsletterDraftSelection
): boolean {
  return (
    Number.isInteger(selection.year) &&
    selection.year >= 2020 &&
    selection.year <= 2100 &&
    Number.isInteger(selection.week) &&
    selection.week >= 1 &&
    selection.week <= 20
  );
}

export function parseTrustedNewsletterDraft(
  value: unknown,
  selection: NewsletterDraftSelection
): SavedNewsletterDraft | null {

  if (
    !validNewsletterDraftSelection(selection) ||
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  const draft =
    value as Record<string, unknown>;

  if (
    typeof draft.id !== "string" ||
    draft.year !== selection.year ||
    draft.week !== selection.week ||
    draft.status !== "draft" ||
    typeof draft.updated_at !== "string" ||
    !Number.isFinite(
      Date.parse(draft.updated_at)
    ) ||
    !Array.isArray(draft.history) ||
    !validArticleSections(draft.sections)
  ) {
    return null;
  }

  const identity: NewsletterDeliveryIdentity = {
    year: selection.year,
    week: selection.week,
    draftId: draft.id,
    revision: getNewsletterDraftRevision({
      id: draft.id,
      status: draft.status,
      updated_at: draft.updated_at,
      sections: draft.sections,
      history: draft.history,
    }),
  };

  if (
    !validNewsletterDeliveryIdentity(identity)
  ) {
    return null;
  }

  return {
    identity,
    sections: draft.sections.map(section => ({
      id: section.id,
      title: section.title,
      body: section.body,
    })),
  };
}

export function createTrustedNewsletterDraftLoader(
  client: SupabaseClient,
  selection: NewsletterDraftSelection
): () => Promise<SavedNewsletterDraft | null> {

  const selected = {
    year: selection.year,
    week: selection.week,
  };

  return async () => {

    const authorization =
      getNewsletterAuthorization();

    if (
      !authorization.deliveryAuthorized ||
      !authorization.verifiedDraftIntegration ||
      !authorization.deliveryEnabled ||
      process.env.NEWSLETTER_VERIFIED_DELIVERY
        !== "enabled"
    ) {
      return null;
    }

    if (
      !validNewsletterDraftSelection(selected)
    ) {
      return null;
    }

    const { data, error } =
      await client
        .from("weekly_newsletter_drafts")
        .select(
          "id,year,week,status,updated_at,sections,history"
        )
        .eq("year", selected.year)
        .eq("week", selected.week)
        .maybeSingle();

    if (error) {
      throw new Error(
        "Trusted newsletter lookup failed."
      );
    }

    const draft =
      parseTrustedNewsletterDraft(
        data,
        selected
      );

    if (!draft) {
      return null;
    }

    const store =
      createNewsletterExecutionStore(
        client
      );

    const execution =
      await store.load(draft.identity);

    if (execution.status === "failed") {
      throw new Error(
        "Newsletter execution lookup failed."
      );
    }

    if (
      execution.status !== "ready" ||
      !execution.record
    ) {
      return null;
    }

    if (
      execution.record.delivery_status
        !== "pending" &&
      execution.record.delivery_status
        !== "claimed"
    ) {
      return null;
    }

    const evidence =
      buildStoredNewsletterEvidence({

        currentDraft: draft.identity,

        record: execution.record,

        commissionerAuthenticated: false,

        commissionerId: null,

        deliveryAuthorized:
          authorization.deliveryAuthorized,

        publicationAuthorized: false,
      });

    if (
      !evidence.sourceVerified ||
      !evidence.scoringFinal ||
      !evidence.articleValidated ||
      !evidence.verifiedDraft ||
      !sameNewsletterDeliveryIdentity(
        draft.identity,
        evidence.verifiedDraft
      )
    ) {
      return null;
    }

    return draft;
  };
}
