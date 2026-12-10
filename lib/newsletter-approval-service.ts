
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
  createNewsletterExecutionStore,
} from "./newsletter-execution-store";

import {
  buildStoredNewsletterEvidence,
} from "./newsletter-stored-execution-evidence";

import {
  evaluateNewsletterPublicationReadiness,
} from "./newsletter-publication-readiness";

import {
  validArticleSections,
} from "./newsletter-article-generation";

import {
  publishApprovedNewsletter,
} from "./newsletter-publication-service";

export type NewsletterApprovalRequest = {
  identity: NewsletterDeliveryIdentity;
  commissionerId: string;
  commissionerAuthenticated: boolean;
};

export type NewsletterApprovalResult = {
  status:
    | "blocked"
    | "invalid"
    | "not-found"
    | "conflict"
    | "ineligible"
    | "approved-not-published"
    | "published"
    | "uncertain"
    | "failed";

  approvalRecorded: boolean;

  published: boolean;

  preservePreviousPublishedEdition: true;
};

function outcome(
  status: NewsletterApprovalResult["status"],
  approvalRecorded = false,
  published = false
): NewsletterApprovalResult {
  return {
    status,
    approvalRecorded,
    published,
    preservePreviousPublishedEdition: true,
  };
}

export async function approveAndPublishNewsletter(
  client: SupabaseClient,
  request: NewsletterApprovalRequest
): Promise<NewsletterApprovalResult> {

  const authorization =
    getNewsletterAuthorization();

  if (
    !authorization.publicationAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !authorization.publicationEnabled ||
    process.env.NEWSLETTER_VERIFIED_DELIVERY
      !== "enabled" ||
    process.env.NEWSLETTER_VERIFIED_PUBLICATION
      !== "enabled" ||
    request.commissionerAuthenticated !== true
  ) {
    return outcome("blocked");
  }

  if (
    !validNewsletterDeliveryIdentity(
      request.identity
    ) ||
    typeof request.commissionerId !== "string" ||
    !request.commissionerId.trim() ||
    request.commissionerId.length > 200
  ) {
    return outcome("invalid");
  }

  let approvalRecorded = false;
  let approvalAttempted = false;

  try {

    const expected = request.identity;

    const { data, error } =
      await client
        .from("weekly_newsletter_drafts")
        .select(
          "id,year,week,status,updated_at,sections,history"
        )
        .eq("id", expected.draftId)
        .eq("year", expected.year)
        .eq("week", expected.week)
        .maybeSingle();

    if (error) {
      return outcome("failed");
    }

    if (!data) {
      return outcome("not-found");
    }

    if (data.status !== "draft") {
      return outcome("conflict");
    }

    const actual: NewsletterDeliveryIdentity = {
      year: data.year,
      week: data.week,
      draftId: String(data.id),
      revision:
        getNewsletterDraftRevision(data),
    };

    if (
      !sameNewsletterDeliveryIdentity(
        expected,
        actual
      )
    ) {
      return outcome("conflict");
    }

    if (!validArticleSections(data.sections)) {
      return outcome("ineligible");
    }

    const store =
      createNewsletterExecutionStore(client);

    const execution =
      await store.load(actual);

    if (execution.status === "failed") {
      return outcome("failed");
    }

    if (
      execution.status !== "ready" ||
      !execution.record
    ) {
      return outcome("ineligible");
    }

    const evidence =
      buildStoredNewsletterEvidence({

        currentDraft: actual,

        record: execution.record,

        commissionerAuthenticated: true,

        commissionerId:
          request.commissionerId,

        deliveryAuthorized:
          authorization.deliveryAuthorized,

        publicationAuthorized:
          authorization.publicationAuthorized,
      });

    const readiness =
      evaluateNewsletterPublicationReadiness(
        evidence
      );

    if (!readiness.approvalReady) {
      return outcome("ineligible");
    }

    if (!evidence.approvalRecorded) {

      approvalAttempted = true;

      const approval =
        await store.recordApproval(
          actual,
          request.commissionerId
        );

      if (approval.status === "failed") {
        return outcome("uncertain");
      }

      if (
        approval.status !== "recorded" &&
        approval.status !== "unchanged"
      ) {
        return outcome("ineligible");
      }
    }

    const confirmed =
      await store.load(actual);

    if (
      confirmed.status !== "ready" ||
      !confirmed.record
    ) {
      return outcome("uncertain");
    }

    const confirmedEvidence =
      buildStoredNewsletterEvidence({

        currentDraft: actual,

        record: confirmed.record,

        commissionerAuthenticated: true,

        commissionerId:
          request.commissionerId,

        deliveryAuthorized:
          authorization.deliveryAuthorized,

        publicationAuthorized:
          authorization.publicationAuthorized,
      });

    const confirmedReadiness =
      evaluateNewsletterPublicationReadiness(
        confirmedEvidence
      );

    approvalRecorded =
      confirmedEvidence.approvalRecorded;

    if (!confirmedReadiness.publicationReady) {
      return outcome(
        "ineligible",
        approvalRecorded
      );
    }

    const publication =
      await publishApprovedNewsletter(
        client,
        {
          identity: actual,
          commissionerId:
            request.commissionerId,
          commissionerAuthenticated: true,
        }
      );

    if (publication.published) {
      return outcome(
        "published",
        true,
        true
      );
    }

    if (publication.status === "uncertain") {
      return outcome(
        "uncertain",
        true
      );
    }

    if (publication.status === "conflict") {
      return outcome(
        "conflict",
        true
      );
    }

    return outcome(
      "approved-not-published",
      true
    );

  } catch {

    return outcome(
      approvalAttempted || approvalRecorded
        ? "uncertain"
        : "failed",
      approvalRecorded
    );
  }
}
