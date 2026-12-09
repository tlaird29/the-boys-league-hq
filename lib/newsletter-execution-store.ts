
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  validNewsletterDeliveryIdentity,
  newsletterDeliveryKey,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import type {
  NewsletterDeliveryReceipt,
} from "./newsletter-delivery-coordinator";

export type NewsletterExecutionRecord = {

  season: number;

  week: number;

  draft_id: string;

  revision: string;

  source_reference: string;

  source_verified: boolean;

  scoring_final: boolean;

  article_validated: boolean;

  delivery_key: string | null;

  delivery_status:
    | "pending"
    | "claimed"
    | "accepted"
    | "delivered"
    | "uncertain";

  delivery_claimed_at: string | null;

  provider_message_id: string | null;

  provider_accepted_at: string | null;

  delivered_at: string | null;

  approved_at: string | null;

  approved_by: string | null;
};

export type NewsletterExecutionStoreResult =

  | {
      status: "blocked";
    }

  | {
      status: "invalid";
    }

  | {
      status: "failed";
    }

  | {
      status: "unchanged";
    }

  | {
      status: "recorded";
    };

function argumentsFor(
  identity: NewsletterDeliveryIdentity
) {

  return {

    p_season: identity.year,

    p_week: identity.week,

    p_draft_id: identity.draftId,

    p_revision: identity.revision,
  };
}

function deliveryAllowed() {

  const authorization =
    getNewsletterAuthorization();

  return (

    authorization.deliveryAuthorized &&

    authorization.verifiedDraftIntegration &&

    authorization.deliveryEnabled &&

    process.env.NEWSLETTER_VERIFIED_DELIVERY
      === "enabled"
  );
}

function approvalAllowed() {

  const authorization =
    getNewsletterAuthorization();

  return (

    authorization.publicationAuthorized &&

    authorization.verifiedDraftIntegration &&

    authorization.publicationEnabled
  );
}

export function createNewsletterExecutionStore(
  client: SupabaseClient
) {

  async function execute(

    functionName: string,

    args: Record<string, unknown>

  ): Promise<NewsletterExecutionStoreResult> {

    try {

      const {data, error} =
        await client.rpc(
          functionName,
          args
        );

      if (error) {

        return {status:"failed"};
      }

      if (data === true) {

        return {status:"recorded"};
      }

      if (data === false) {

        return {status:"unchanged"};
      }

      return {status:"failed"};

    } catch {

      return {status:"failed"};
    }
  }

  async function load(

    identity: NewsletterDeliveryIdentity

  ): Promise<{

    status:
      | "blocked"
      | "invalid"
      | "failed"
      | "ready"
      | "not-found";

    record:
      NewsletterExecutionRecord | null;

  }> {

    if (
      !deliveryAllowed() &&
      !approvalAllowed()
    ) {

      return {

        status:"blocked",

        record:null,
      };
    }

    if (
      !validNewsletterDeliveryIdentity(
        identity
      )
    ) {

      return {

        status:"invalid",

        record:null,
      };
    }

    try {

      const {data, error} =
        await client
          .from(
            "newsletter_execution_records"
          )
          .select("*")
          .eq("season", identity.year)
          .eq("week", identity.week)
          .eq("draft_id", identity.draftId)
          .eq("revision", identity.revision)
          .maybeSingle();

      if (error) {

        return {

          status:"failed",

          record:null,
        };
      }

      if (!data) {

        return {

          status:"not-found",

          record:null,
        };
      }

      return {

        status:"ready",

        record:
          data as NewsletterExecutionRecord,
      };

    } catch {

      return {

        status:"failed",

        record:null,
      };
    }
  }

  async function claim(

    identity: NewsletterDeliveryIdentity,

    deliveryKey: string

  ): Promise<NewsletterExecutionStoreResult> {

    if (!deliveryAllowed()) {

      return {status:"blocked"};
    }

    if (
      !validNewsletterDeliveryIdentity(
        identity
      ) ||

      newsletterDeliveryKey(identity)
        !== deliveryKey
    ) {

      return {status:"invalid"};
    }

    return execute(

      "claim_newsletter_delivery",

      {

        ...argumentsFor(identity),

        p_delivery_key: deliveryKey,
      }
    );
  }

  async function recordAcceptance(

    identity: NewsletterDeliveryIdentity,

    deliveryKey: string,

    receipt: NewsletterDeliveryReceipt

  ): Promise<NewsletterExecutionStoreResult> {

    if (!deliveryAllowed()) {

      return {status:"blocked"};
    }

    if (
      !validNewsletterDeliveryIdentity(
        identity
      ) ||

      newsletterDeliveryKey(identity)
        !== deliveryKey ||

      typeof receipt.messageId !== "string" ||

      receipt.messageId.trim().length === 0 ||

      receipt.messageId.length > 200 ||

      !Number.isFinite(
        Date.parse(receipt.acceptedAt)
      )
    ) {

      return {status:"invalid"};
    }

    return execute(

      "record_newsletter_acceptance",

      {

        ...argumentsFor(identity),

        p_delivery_key: deliveryKey,

        p_message_id:
          receipt.messageId,

        p_accepted_at:
          receipt.acceptedAt,
      }
    );
  }

  async function markUncertain(

    identity: NewsletterDeliveryIdentity,

    deliveryKey: string

  ): Promise<NewsletterExecutionStoreResult> {

    if (!deliveryAllowed()) {

      return {status:"blocked"};
    }

    if (
      !validNewsletterDeliveryIdentity(
        identity
      ) ||

      newsletterDeliveryKey(identity)
        !== deliveryKey
    ) {

      return {status:"invalid"};
    }

    return execute(

      "mark_newsletter_delivery_uncertain",

      {

        ...argumentsFor(identity),

        p_delivery_key: deliveryKey,
      }
    );
  }

  async function confirmDelivery(

    messageId: string,

    deliveredAt: string

  ): Promise<NewsletterExecutionStoreResult> {

    if (!deliveryAllowed()) {

      return {status:"blocked"};
    }

    if (
      typeof messageId !== "string" ||

      !messageId.trim() ||

      messageId.length > 200 ||

      !Number.isFinite(
        Date.parse(deliveredAt)
      )
    ) {

      return {status:"invalid"};
    }

    return execute(

      "confirm_newsletter_delivery",

      {

        p_message_id: messageId,

        p_delivered_at: deliveredAt,
      }
    );
  }

  async function recordApproval(

    identity: NewsletterDeliveryIdentity,

    commissionerId: string

  ): Promise<NewsletterExecutionStoreResult> {

    if (!approvalAllowed()) {

      return {status:"blocked"};
    }

    if (
      !validNewsletterDeliveryIdentity(
        identity
      ) ||

      typeof commissionerId !== "string" ||

      !commissionerId.trim() ||

      commissionerId.length > 200
    ) {

      return {status:"invalid"};
    }

    return execute(

      "record_newsletter_revision_approval",

      {

        ...argumentsFor(identity),

        p_approved_by:
          commissionerId,
      }
    );
  }

  return {

    load,

    claim,

    recordAcceptance,

    markUncertain,

    confirmDelivery,

    recordApproval,
  };
}
