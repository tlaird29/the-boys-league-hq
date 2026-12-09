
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
  sameNewsletterDeliveryIdentity,
  validNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  createNewsletterExecutionStore,
} from "./newsletter-execution-store";

import {
  buildStoredNewsletterEvidence,
} from "./newsletter-stored-execution-evidence";

import {
  coordinateNewsletterPublication,
  type NewsletterPublicationCandidate,
  type NewsletterPublicationResult,
} from "./newsletter-publication-coordinator";

import {
  validArticleSections,
  type ArticleSection,
} from "./newsletter-article-generation";

type DraftRow = {

  id: string;

  year: number;

  week: number;

  status: string;

  updated_at: string;

  sections: unknown;

  history: unknown;
};

export type NewsletterPublicationRequest = {

  identity: NewsletterDeliveryIdentity;

  commissionerId: string;

  commissionerAuthenticated: boolean;
};

export async function publishApprovedNewsletter(

  client: SupabaseClient,

  request: NewsletterPublicationRequest

): Promise<NewsletterPublicationResult> {

  const authorization =
    getNewsletterAuthorization();

  const authorized =

    authorization.publicationAuthorized &&

    authorization.verifiedDraftIntegration &&

    authorization.publicationEnabled &&

    request.commissionerAuthenticated === true &&

    typeof request.commissionerId === "string" &&

    request.commissionerId.trim().length > 0 &&

    request.commissionerId.length <= 200;

  const executionEnabled =

    process.env.NEWSLETTER_VERIFIED_DELIVERY
      === "enabled" &&

    process.env.NEWSLETTER_VERIFIED_PUBLICATION
      === "enabled";

  let snapshot: DraftRow | null = null;

  async function loadCandidate(

    expected: NewsletterDeliveryIdentity

  ): Promise<NewsletterPublicationCandidate | null> {

    if (
      !validNewsletterDeliveryIdentity(
        expected
      )
    ) {

      return null;
    }

    const {data, error} =
      await client
        .from("weekly_newsletter_drafts")
        .select(
          "id,year,week,status,updated_at,sections,history"
        )
        .eq("year", expected.year)
        .eq("week", expected.week)
        .eq("id", expected.draftId)
        .maybeSingle();

    if (error) {

      throw new Error(
        "Newsletter draft lookup failed."
      );
    }

    if (!data) {

      return null;
    }

    const draft =
      data as DraftRow;

    if (
      draft.status !== "draft" ||
      !validArticleSections(
        draft.sections
      )
    ) {

      return null;
    }

    const actual:
      NewsletterDeliveryIdentity = {

        year: draft.year,

        week: draft.week,

        draftId: String(draft.id),

        revision:
          getNewsletterDraftRevision(
            draft
          ),
      };

    if (
      !sameNewsletterDeliveryIdentity(
        expected,
        actual
      )
    ) {

      return null;
    }

    const store =
      createNewsletterExecutionStore(
        client
      );

    const execution =
      await store.load(actual);

    if (
      execution.status !== "ready" ||
      !execution.record
    ) {

      return null;
    }

    const evidence =
      buildStoredNewsletterEvidence({

        currentDraft: actual,

        record: execution.record,

        commissionerAuthenticated:
          request.commissionerAuthenticated,

        commissionerId:
          request.commissionerId,

        deliveryAuthorized:
          authorization.deliveryAuthorized,

        publicationAuthorized:
          authorization.publicationAuthorized,
      });

    snapshot = draft;

    return {

      identity: actual,

      sections:
        draft.sections as ArticleSection[],

      evidence,
    };
  }

  return coordinateNewsletterPublication(

    request.identity,

    {

      authorized,

      executionEnabled,

      loadCandidate,

      publishAtomically:
        async expected => {

          const draft = snapshot;

          if (!draft) {

            return "rejected";
          }

          const actual:
            NewsletterDeliveryIdentity = {

              year: draft.year,

              week: draft.week,

              draftId: String(draft.id),

              revision:
                getNewsletterDraftRevision(
                  draft
                ),
            };

          if (
            !sameNewsletterDeliveryIdentity(
              expected,
              actual
            )
          ) {

            return "conflict";
          }

          const {data, error} =
            await client.rpc(

              "publish_verified_newsletter",

              {

                p_season:
                  expected.year,

                p_week:
                  expected.week,

                p_draft_id:
                  expected.draftId,

                p_revision:
                  expected.revision,

                p_expected_updated_at:
                  draft.updated_at,

                p_expected_sections:
                  draft.sections,

                p_expected_history:
                  draft.history,

                p_commissioner_id:
                  request.commissionerId,
              }
            );

          if (error) {

            throw new Error(
              "Newsletter publication transaction failed."
            );
          }

          if (

            data === "published" ||

            data === "already-published" ||

            data === "conflict" ||

            data === "rejected"

          ) {

            return data;
          }

          throw new Error(
            "Unexpected publication transaction result."
          );
        },
    }
  );
}
