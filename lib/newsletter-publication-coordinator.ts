
import {
  sameNewsletterDeliveryIdentity,
  validNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  evaluateNewsletterPublicationReadiness,
  type NewsletterPublicationEvidence,
} from "./newsletter-publication-readiness";

import {
  validArticleSections,
  type ArticleSection,
} from "./newsletter-article-generation";

export type NewsletterPublicationCandidate = {

  identity: NewsletterDeliveryIdentity;

  sections: ArticleSection[];

  evidence: NewsletterPublicationEvidence;
};

export type NewsletterPublicationDependencies = {

  authorized: boolean;

  executionEnabled: boolean;

  loadCandidate:
    (
      identity: NewsletterDeliveryIdentity
    ) => Promise<
      NewsletterPublicationCandidate | null
    >;

  publishAtomically:
    (
      identity: NewsletterDeliveryIdentity
    ) => Promise<
      "published" |
      "already-published" |
      "conflict" |
      "rejected"
    >;
};

export type NewsletterPublicationResult = {

  status:
    | "blocked"
    | "invalid"
    | "not-found"
    | "ineligible"
    | "conflict"
    | "published"
    | "already-published"
    | "rejected"
    | "uncertain"
    | "failed";

  published: boolean;

  preservePreviousPublishedEdition: true;
};

function outcome(
  status: NewsletterPublicationResult["status"]
): NewsletterPublicationResult {

  return {

    status,

    published:
      status === "published" ||
      status === "already-published",

    preservePreviousPublishedEdition: true,
  };
}

export async function coordinateNewsletterPublication(

  expected: NewsletterDeliveryIdentity,

  dependencies: NewsletterPublicationDependencies

): Promise<NewsletterPublicationResult> {

  if (
    dependencies.authorized !== true ||
    dependencies.executionEnabled !== true
  ) {

    return outcome("blocked");
  }

  if (
    !validNewsletterDeliveryIdentity(
      expected
    )
  ) {

    return outcome("invalid");
  }

  let publicationAttempted = false;

  try {

    const candidate =
      await dependencies.loadCandidate(
        expected
      );

    if (!candidate) {

      return outcome("not-found");
    }

    if (
      !sameNewsletterDeliveryIdentity(
        expected,
        candidate.identity
      )
    ) {

      return outcome("conflict");
    }

    if (
      !candidate.evidence.currentDraft ||
      !sameNewsletterDeliveryIdentity(
        expected,
        candidate.evidence.currentDraft
      )
    ) {

      return outcome("conflict");
    }

    if (
      !validArticleSections(
        candidate.sections
      )
    ) {

      return outcome("ineligible");
    }

    const readiness =
      evaluateNewsletterPublicationReadiness(
        candidate.evidence
      );

    if (!readiness.publicationReady) {

      return outcome("ineligible");
    }

    publicationAttempted = true;

    const result =
      await dependencies.publishAtomically(
        expected
      );

    if (
      result !== "published" &&
      result !== "already-published" &&
      result !== "conflict" &&
      result !== "rejected"
    ) {

      return outcome("uncertain");
    }

    return outcome(result);

  } catch {

    return outcome(
      publicationAttempted
        ? "uncertain"
        : "failed"
    );
  }
}
