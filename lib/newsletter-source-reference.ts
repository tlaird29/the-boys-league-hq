
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  validateNewsletterWeekEvidence,
} from "./newsletter-week-evidence-reader";

import {
  newsletterLocalDate,
  newsletterDeliveryWindow,
} from "./newsletter-scheduled-selection";

import type {
  NewsletterWeekEvidence,
} from "./newsletter-forward-only";

export async function verifyNewsletterSourceReference(
  client: SupabaseClient,
  evidence: NewsletterWeekEvidence,
  sourceReference: string,
  now = new Date()
): Promise<boolean> {
  const authorization =
    getNewsletterAuthorization();

  const reference =
    process.env
      .NEWSLETTER_AUTHORIZATION_REFERENCE
      ?.trim();

  if (
    !authorization.processingAuthorized ||
    !authorization.deliveryAuthorized ||
    !authorization.verifiedDraftIntegration ||
    !reference ||
    !newsletterDeliveryWindow(now) ||
    typeof sourceReference !== "string" ||
    !sourceReference.trim() ||
    sourceReference.length > 200
  ) {
    return false;
  }

  try {
    const { data, error } =
      await client
        .from("newsletter_week_evidence")
        .select(
          "season,week,scheduled_edition_date,source_reference,authorization_reference,source_verified,scoring_final,season_active,retrieved_at"
        )
        .eq("season", evidence.year)
        .eq("week", evidence.week)
        .eq(
          "scheduled_edition_date",
          newsletterLocalDate(now)
        )
        .eq(
          "authorization_reference",
          reference
        )
        .eq(
          "source_reference",
          sourceReference
        )
        .maybeSingle();

    if (error || !data) {
      return false;
    }

    const verified =
      validateNewsletterWeekEvidence(
        data,
        reference,
        now
      );

    return (
      verified !== null &&
      verified.year === evidence.year &&
      verified.week === evidence.week &&
      verified.scheduledEditionDate ===
        evidence.scheduledEditionDate &&
      verified.scoringFinal === true &&
      verified.sourceVerified === true &&
      verified.seasonActive === true
    );

  } catch {
    return false;
  }
}
