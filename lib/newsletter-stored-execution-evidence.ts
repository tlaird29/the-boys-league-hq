
import {

  sameNewsletterDeliveryIdentity,

  validNewsletterDeliveryIdentity,

  newsletterDeliveryKey,

  type NewsletterDeliveryIdentity,

} from "./newsletter-delivery-identity";

import {

  emptyNewsletterPublicationEvidence,

  type NewsletterPublicationEvidence,

} from "./newsletter-publication-readiness";

import type {

  NewsletterExecutionRecord,

} from "./newsletter-execution-store";

export type NewsletterStoredEvidenceInput = {

  currentDraft:
    NewsletterDeliveryIdentity;

  record:
    NewsletterExecutionRecord | null;

  commissionerAuthenticated:
    boolean;

  commissionerId:
    string | null;

  deliveryAuthorized:
    boolean;

  publicationAuthorized:
    boolean;
};

function validDate(
  value: string | null
): boolean {

  return (

    typeof value === "string" &&

    Number.isFinite(
      Date.parse(value)
    ) &&

    Date.parse(value) <=
      Date.now() + 300000
  );
}

export function buildStoredNewsletterEvidence(

  input: NewsletterStoredEvidenceInput

): NewsletterPublicationEvidence {

  const evidence =
    emptyNewsletterPublicationEvidence();

  if (
    !validNewsletterDeliveryIdentity(
      input.currentDraft
    )
  ) {

    return evidence;
  }

  evidence.currentDraft =
    input.currentDraft;

  evidence.deliveryAuthorized =
    input.deliveryAuthorized === true;

  evidence.publicationAuthorized =
    input.publicationAuthorized === true;

  evidence.commissionerAuthenticated =

    input.commissionerAuthenticated === true &&

    typeof input.commissionerId === "string" &&

    input.commissionerId.trim().length > 0;

  const record = input.record;

  if (!record) {

    return evidence;
  }

  const identity:
    NewsletterDeliveryIdentity = {

      year: record.season,

      week: record.week,

      draftId: record.draft_id,

      revision: record.revision,
    };

  if (
    !sameNewsletterDeliveryIdentity(
      input.currentDraft,
      identity
    )
  ) {

    return evidence;
  }

  evidence.sourceVerified =

    record.source_verified === true &&

    typeof record.source_reference === "string" &&

    record.source_reference.trim().length > 0;

  evidence.scoringFinal =
    record.scoring_final === true;

  evidence.articleValidated =
    record.article_validated === true;

  if (

    evidence.sourceVerified &&

    evidence.scoringFinal &&

    evidence.articleValidated

  ) {

    evidence.verifiedDraft =
      identity;
  }

  const deliveryConfirmed =

    record.delivery_status === "delivered" &&

    record.delivery_key ===
      newsletterDeliveryKey(identity) &&

    typeof record.provider_message_id === "string" &&

    record.provider_message_id.trim().length > 0 &&

    validDate(record.delivery_claimed_at) &&

    validDate(record.provider_accepted_at) &&

    validDate(record.delivered_at) &&

    Date.parse(record.provider_accepted_at!) >=
      Date.parse(record.delivery_claimed_at!) &&

    Date.parse(record.delivered_at!) >=
      Date.parse(record.provider_accepted_at!);

  if (deliveryConfirmed) {

    evidence.deliveredDraft =
      identity;
  }

  const approvalConfirmed =

    deliveryConfirmed &&

    evidence.commissionerAuthenticated &&

    record.approved_by ===
      input.commissionerId &&

    validDate(record.approved_at) &&

    Date.parse(record.approved_at!) >=
      Date.parse(record.delivered_at!);

  if (approvalConfirmed) {

    evidence.approvalRecorded = true;

    evidence.approvedDraft =
      identity;
  }

  return evidence;
}
