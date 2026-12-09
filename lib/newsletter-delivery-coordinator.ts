
import {
  buildNewsletterApprovalEmail,
} from "./newsletter-approval-email";

import {
  newsletterDeliveryKey,
  sameNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  evaluateNewsletterPublicationReadiness,
  type NewsletterPublicationEvidence,
} from "./newsletter-publication-readiness";

import type {
  ArticleSection,
} from "./newsletter-article-generation";

import type {
  NewsletterApprovalEmail,
} from "./newsletter-approval-email";

export type NewsletterDeliveryReceipt = {

  messageId: string;

  acceptedAt: string;
};

export type NewsletterDeliveryCandidate = {

  identity: NewsletterDeliveryIdentity;

  sections: ArticleSection[];

  evidence: NewsletterPublicationEvidence;
};

export type NewsletterDeliveryDependencies = {

  authorized: boolean;

  executionEnabled: boolean;

  loadCandidate:
    () => Promise<
      NewsletterDeliveryCandidate | null
    >;

  claim:
    (
      identity: NewsletterDeliveryIdentity,
      deliveryKey: string
    ) => Promise<boolean>;

  verifyCurrent:
    (
      identity: NewsletterDeliveryIdentity
    ) => Promise<boolean>;

  send:
    (
      email: NewsletterApprovalEmail
    ) => Promise<NewsletterDeliveryReceipt>;

  recordAcceptance:
    (
      identity: NewsletterDeliveryIdentity,
      deliveryKey: string,
      receipt: NewsletterDeliveryReceipt
    ) => Promise<boolean>;

  recordUncertain:
    (
      identity: NewsletterDeliveryIdentity,
      deliveryKey: string
    ) => Promise<void>;
};

export type NewsletterDeliveryResult = {

  status:
    | "blocked"
    | "no-candidate"
    | "ineligible"
    | "already-claimed"
    | "stale"
    | "accepted"
    | "uncertain"
    | "failed";

  providerRequests: number;

  emailsAccepted: number;

  receiptRecorded: boolean;

  deliveryConfirmed: false;

  published: false;
};

function outcome(
  status: NewsletterDeliveryResult["status"],
  providerRequests = 0,
  emailsAccepted = 0,
  receiptRecorded = false
): NewsletterDeliveryResult {

  return {

    status,

    providerRequests,

    emailsAccepted,

    receiptRecorded,

    deliveryConfirmed: false,

    published: false,
  };
}

export async function coordinateNewsletterDelivery(
  dependencies: NewsletterDeliveryDependencies
): Promise<NewsletterDeliveryResult> {

  if (
    dependencies.authorized !== true ||
    dependencies.executionEnabled !== true
  ) {

    return outcome("blocked");
  }

  let candidate:
    NewsletterDeliveryCandidate | null =
    null;

  let deliveryKey = "";

  let claimed = false;

  let providerRequests = 0;

  let emailsAccepted = 0;

  try {

    candidate =
      await dependencies.loadCandidate();

    if (!candidate) {

      return outcome("no-candidate");
    }

    const readiness =
      evaluateNewsletterPublicationReadiness(
        candidate.evidence
      );

    if (
      !readiness.deliveryReady ||
      !candidate.evidence.currentDraft ||
      !sameNewsletterDeliveryIdentity(
        candidate.identity,
        candidate.evidence.currentDraft
      )
    ) {

      return outcome("ineligible");
    }

    const email =
      buildNewsletterApprovalEmail(
        candidate.identity,
        candidate.sections
      );

    deliveryKey =
      newsletterDeliveryKey(
        candidate.identity
      );

    if (
      email.idempotencyKey !== deliveryKey
    ) {

      return outcome("ineligible");
    }

    claimed =
      await dependencies.claim(
        candidate.identity,
        deliveryKey
      );

    if (!claimed) {

      return outcome("already-claimed");
    }

    const stillCurrent =
      await dependencies.verifyCurrent(
        candidate.identity
      );

    if (!stillCurrent) {

      await dependencies.recordUncertain(
        candidate.identity,
        deliveryKey
      );

      return outcome("stale");
    }

    providerRequests++;

    const receipt =
      await dependencies.send(email);

    if (
      typeof receipt.messageId !== "string" ||
      !receipt.messageId.trim() ||
      !Number.isFinite(
        Date.parse(receipt.acceptedAt)
      )
    ) {

      throw new Error(
        "Invalid provider acceptance receipt."
      );
    }

    emailsAccepted++;

    const recorded =
      await dependencies.recordAcceptance(
        candidate.identity,
        deliveryKey,
        receipt
      );

    if (!recorded) {

      await dependencies.recordUncertain(
        candidate.identity,
        deliveryKey
      );

      return outcome(
        "uncertain",
        providerRequests,
        emailsAccepted
      );
    }

    return outcome(
      "accepted",
      providerRequests,
      emailsAccepted,
      true
    );

  } catch {

    if (
      claimed &&
      candidate &&
      deliveryKey
    ) {

      try {

        await dependencies.recordUncertain(
          candidate.identity,
          deliveryKey
        );

      } catch {

        // Preserve the uncertain outcome.
        // Do not automatically resend.
      }
    }

    return outcome(

      claimed || providerRequests > 0
        ? "uncertain"
        : "failed",

      providerRequests,

      emailsAccepted
    );
  }
}
