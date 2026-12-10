
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  parseTrustedNewsletterDraft,
  validNewsletterDraftSelection,
} from "./newsletter-trusted-draft-loader";

import {
  sameNewsletterDeliveryIdentity,
  validNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  newsletterLocalDate,
} from "./newsletter-scheduled-selection";

export type VerifiedNewsletterRegistration = {
  identity: NewsletterDeliveryIdentity;
  sourceReference: string;
  sourceVerified: boolean;
  scoringFinal: boolean;
  articleValidated: boolean;
  deliveryDate: string;
};

export function validNewsletterRegistration(
  request: VerifiedNewsletterRegistration,
  now = new Date()
): boolean {

  if (
    !Number.isFinite(now.getTime()) ||
    !validNewsletterDeliveryIdentity(
      request.identity
    ) ||
    !validNewsletterDraftSelection(
      request.identity
    ) ||
    typeof request.sourceReference !== "string" ||
    request.sourceReference.trim().length === 0 ||
    request.sourceReference.length > 200 ||
    request.sourceVerified !== true ||
    request.scoringFinal !== true ||
    request.articleValidated !== true ||
    !/^\d{4}-\d{2}-\d{2}$/.test(
      request.deliveryDate
    )
  ) {
    return false;
  }

  const date =
    new Date(
      `${request.deliveryDate}T12:00:00Z`
    );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10)
      !== request.deliveryDate ||
    date.getUTCDay() !== 3
  ) {
    return false;
  }

  const today =
    newsletterLocalDate(now);

  const latest =
    new Date(`${today}T12:00:00Z`);

  latest.setUTCDate(
    latest.getUTCDate() + 7
  );

  return (
    request.deliveryDate >= today &&
    request.deliveryDate <=
      latest.toISOString().slice(0, 10)
  );
}

export async function registerVerifiedNewsletter(
  client: SupabaseClient,
  request: VerifiedNewsletterRegistration
) {

  const authorization =
    getNewsletterAuthorization();

  if (
    !authorization.deliveryAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !authorization.deliveryEnabled ||
    process.env.NEWSLETTER_SCHEDULED_DELIVERY
      !== "enabled"
  ) {
    return {
      status: "blocked",
      registered: false,
    } as const;
  }

  if (!validNewsletterRegistration(request)) {
    return {
      status: "invalid",
      registered: false,
    } as const;
  }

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
      return {
        status: "failed",
        registered: false,
      } as const;
    }

    const draft =
      parseTrustedNewsletterDraft(
        data,
        expected
      );

    if (
      !data ||
      !draft ||
      !sameNewsletterDeliveryIdentity(
        expected,
        draft.identity
      )
    ) {
      return {
        status: "conflict",
        registered: false,
      } as const;
    }

    const registration =
      await client.rpc(
        "register_scheduled_newsletter",
        {
          p_season: expected.year,
          p_week: expected.week,
          p_draft_id: expected.draftId,
          p_revision: expected.revision,
          p_source_reference:
            request.sourceReference,
          p_expected_updated_at:
            data.updated_at,
          p_delivery_date:
            request.deliveryDate,
        }
      );

    if (registration.error) {
      return {
        status: "uncertain",
        registered: false,
      } as const;
    }

    if (registration.data !== true) {
      return {
        status: "conflict",
        registered: false,
      } as const;
    }

    return {
      status: "registered",
      registered: true,
    } as const;

  } catch {

    return {
      status: "uncertain",
      registered: false,
    } as const;
  }
}
