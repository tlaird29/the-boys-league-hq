
import {
  validNewsletterDeliveryIdentity,
  sameNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

export type NewsletterPublicationEvidence = {

  currentDraft:
    NewsletterDeliveryIdentity | null;

  verifiedDraft:
    NewsletterDeliveryIdentity | null;

  deliveredDraft:
    NewsletterDeliveryIdentity | null;

  approvedDraft:
    NewsletterDeliveryIdentity | null;

  sourceVerified: boolean;

  articleValidated: boolean;

  scoringFinal: boolean;

  commissionerAuthenticated: boolean;

  approvalRecorded: boolean;

  deliveryAuthorized: boolean;

  publicationAuthorized: boolean;
};

export function evaluateNewsletterPublicationReadiness(
  evidence: NewsletterPublicationEvidence
) {

  const current =
    evidence.currentDraft;

  const validCurrent =
    current !== null &&
    validNewsletterDeliveryIdentity(
      current
    );

  const verifiedRevisionMatches =
    validCurrent &&
    evidence.verifiedDraft !== null &&
    sameNewsletterDeliveryIdentity(
      current!,
      evidence.verifiedDraft
    );

  const deliveredRevisionMatches =
    validCurrent &&
    evidence.deliveredDraft !== null &&
    sameNewsletterDeliveryIdentity(
      current!,
      evidence.deliveredDraft
    );

  const approvedRevisionMatches =
    validCurrent &&
    evidence.approvedDraft !== null &&
    sameNewsletterDeliveryIdentity(
      current!,
      evidence.approvedDraft
    );

  const requirements = [

    {
      id: "current-draft",
      label: "A valid saved draft exists",
      passed: validCurrent,
    },

    {
      id: "verified-source",
      label: "League source verified",
      passed:
        evidence.sourceVerified === true,
    },

    {
      id: "final-scoring",
      label: "Weekly scoring finalized",
      passed:
        evidence.scoringFinal === true,
    },

    {
      id: "article-validation",
      label: "Article validation passed",
      passed:
        evidence.articleValidated === true,
    },

    {
      id: "verified-revision",
      label: "Verified revision matches saved draft",
      passed:
        verifiedRevisionMatches,
    },

    {
      id: "delivery-authorization",
      label: "Commissioner email delivery authorized",
      passed:
        evidence.deliveryAuthorized === true,
    },

    {
      id: "delivered-revision",
      label: "Delivered revision matches saved draft",
      passed:
        deliveredRevisionMatches,
    },

    {
      id: "commissioner-authentication",
      label: "Commissioner identity verified",
      passed:
        evidence.commissionerAuthenticated === true,
    },

    {
      id: "recorded-approval",
      label: "Commissioner approval recorded",
      passed:
        evidence.approvalRecorded === true,
    },

    {
      id: "approved-revision",
      label: "Approved revision matches saved draft",
      passed:
        approvedRevisionMatches,
    },

    {
      id: "publication-authorization",
      label: "League publication authorized",
      passed:
        evidence.publicationAuthorized === true,
    },
  ];

  const deliveryReady =
    validCurrent &&
    evidence.sourceVerified === true &&
    evidence.scoringFinal === true &&
    evidence.articleValidated === true &&
    verifiedRevisionMatches &&
    evidence.deliveryAuthorized === true;

  const approvalReady =
    deliveryReady &&
    deliveredRevisionMatches &&
    evidence.commissionerAuthenticated === true;

  const publicationReady =
    requirements.every(
      requirement => requirement.passed
    );

  return {

    deliveryReady,

    approvalReady,

    publicationReady,

    verifiedRevisionMatches,

    deliveredRevisionMatches,

    approvedRevisionMatches,

    requiresNewApproval:
      !approvedRevisionMatches ||
      !evidence.approvalRecorded,

    preservePreviousPublishedEdition:
      true,

    requirements,

    blockers:
      requirements
        .filter(
          requirement =>
            !requirement.passed
        )
        .map(
          requirement =>
            requirement.label
        ),

    automaticExecutionEnabled:
      false,

    published: false,
  };
}

export function emptyNewsletterPublicationEvidence():
  NewsletterPublicationEvidence {

  return {

    currentDraft: null,

    verifiedDraft: null,

    deliveredDraft: null,

    approvedDraft: null,

    sourceVerified: false,

    articleValidated: false,

    scoringFinal: false,

    commissionerAuthenticated: false,

    approvalRecorded: false,

    deliveryAuthorized: false,

    publicationAuthorized: false,
  };
}
