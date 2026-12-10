
import {
  coordinateNewsletterDelivery,
  type NewsletterDeliveryResult,
  type NewsletterDeliveryReceipt,
} from "./newsletter-delivery-coordinator";

import {
  validNewsletterDeliveryIdentity,
  sameNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  buildStoredNewsletterEvidence,
} from "./newsletter-stored-execution-evidence";

import type {
  NewsletterExecutionRecord,
  NewsletterExecutionStoreResult,
} from "./newsletter-execution-store";

import type {
  NewsletterEmailProvider,
} from "./newsletter-resend-provider";

import type {
  ArticleSection,
} from "./newsletter-article-generation";

export type SavedNewsletterDraft = {
  identity: NewsletterDeliveryIdentity;
  sections: ArticleSection[];
};

export type NewsletterDeliveryStore = {
  load: (
    identity: NewsletterDeliveryIdentity
  ) => Promise<{
    status:
      | "blocked"
      | "invalid"
      | "failed"
      | "ready"
      | "not-found";

    record: NewsletterExecutionRecord | null;
  }>;

  claim: (
    identity: NewsletterDeliveryIdentity,
    deliveryKey: string
  ) => Promise<NewsletterExecutionStoreResult>;

  recordAcceptance: (
    identity: NewsletterDeliveryIdentity,
    deliveryKey: string,
    receipt: NewsletterDeliveryReceipt
  ) => Promise<NewsletterExecutionStoreResult>;

  markUncertain: (
    identity: NewsletterDeliveryIdentity,
    deliveryKey: string
  ) => Promise<NewsletterExecutionStoreResult>;
};

export type NewsletterDeliveryAdapterInput = {
  authorized: boolean;
  executionEnabled: boolean;

  loadDraft:
    () => Promise<SavedNewsletterDraft | null>;

  store: NewsletterDeliveryStore;

  provider: NewsletterEmailProvider;
};

export async function executeNewsletterDelivery(
  input: NewsletterDeliveryAdapterInput
): Promise<NewsletterDeliveryResult> {

  return coordinateNewsletterDelivery({

    authorized:
      input.authorized === true,

    executionEnabled:
      input.executionEnabled === true,

    loadCandidate: async () => {

      const draft =
        await input.loadDraft();

      if (!draft) {
        return null;
      }

      if (
        !validNewsletterDeliveryIdentity(
          draft.identity
        )
      ) {
        throw new Error(
          "Invalid saved newsletter identity."
        );
      }

      const stored =
        await input.store.load(
          draft.identity
        );

      if (
        stored.status === "failed" ||
        stored.status === "blocked" ||
        stored.status === "invalid"
      ) {
        throw new Error(
          "Newsletter execution storage unavailable."
        );
      }

      if (
        stored.status !== "ready" ||
        !stored.record
      ) {
        return null;
      }

      if (
        stored.record.delivery_status
          !== "pending"
      ) {
        return null;
      }

      const evidence =
        buildStoredNewsletterEvidence({

          currentDraft:
            draft.identity,

          record:
            stored.record,

          commissionerAuthenticated:
            false,

          commissionerId:
            null,

          deliveryAuthorized:
            input.authorized,

          publicationAuthorized:
            false,
        });

      return {
        identity: draft.identity,
        sections: draft.sections,
        evidence,
      };
    },

    claim: async (
      identity,
      deliveryKey
    ) => {

      const result =
        await input.store.claim(
          identity,
          deliveryKey
        );

      if (
        result.status === "failed" ||
        result.status === "blocked" ||
        result.status === "invalid"
      ) {
        throw new Error(
          "Unable to claim newsletter delivery."
        );
      }

      return result.status === "recorded";
    },

    verifyCurrent: async identity => {

      const latest =
        await input.loadDraft();

      if (
        !latest ||
        !sameNewsletterDeliveryIdentity(
          identity,
          latest.identity
        )
      ) {
        return false;
      }

      const stored =
        await input.store.load(identity);

      if (
        stored.status !== "ready" ||
        !stored.record ||
        stored.record.delivery_status
          !== "claimed"
      ) {
        return false;
      }

      const evidence =
        buildStoredNewsletterEvidence({

          currentDraft:
            identity,

          record:
            stored.record,

          commissionerAuthenticated:
            false,

          commissionerId:
            null,

          deliveryAuthorized:
            input.authorized,

          publicationAuthorized:
            false,
        });

      return (
        evidence.sourceVerified &&
        evidence.scoringFinal &&
        evidence.articleValidated &&
        evidence.verifiedDraft !== null &&
        sameNewsletterDeliveryIdentity(
          identity,
          evidence.verifiedDraft
        )
      );
    },

    send: input.provider,

    recordAcceptance: async (
      identity,
      deliveryKey,
      receipt
    ) => {

      const result =
        await input.store.recordAcceptance(
          identity,
          deliveryKey,
          receipt
        );

      return result.status === "recorded";
    },

    recordUncertain: async (
      identity,
      deliveryKey
    ) => {

      const result =
        await input.store.markUncertain(
          identity,
          deliveryKey
        );

      if (
        result.status !== "recorded" &&
        result.status !== "unchanged"
      ) {
        throw new Error(
          "Unable to record uncertain delivery."
        );
      }
    },
  });
}
