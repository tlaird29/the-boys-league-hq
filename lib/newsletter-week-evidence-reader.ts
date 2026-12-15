
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  evaluateForwardOnlyNewsletter,
  readNewsletterActivation,
  type NewsletterWeekEvidence,
} from "./newsletter-forward-only";

import {
  newsletterLocalDate,
  newsletterDeliveryWindow,
} from "./newsletter-scheduled-selection";

export const NEWSLETTER_WEEK_EVIDENCE_POLICY =
  Object.freeze({
    version: "1.0.0",
    maximumEvidenceAgeHours: 24,
    trustedEvidenceWriterVerified: false,
    historicalBackfillEnabled: false,
    missedEditionBackfillEnabled: false,
  });

export function validateNewsletterWeekEvidence(
  value: unknown,
  authorizationReference: string,
  now = new Date()
): NewsletterWeekEvidence | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    !authorizationReference.trim() ||
    !newsletterDeliveryWindow(now)
  ) {
    return null;
  }

  const row =
    value as Record<string, unknown>;

  if (
    typeof row.season !== "number" ||
    typeof row.week !== "number" ||
    typeof row.retrieved_at !== "string" ||
    typeof row.source_reference !== "string" ||
    !row.source_reference.trim() ||
    row.source_reference.length > 200 ||
    row.authorization_reference !==
      authorizationReference ||
    row.source_verified !== true ||
    row.scoring_final !== true ||
    row.season_active !== true ||
    row.scheduled_edition_date !==
      newsletterLocalDate(now)
  ) {
    return null;
  }

  const age =
    now.getTime() -
    Date.parse(row.retrieved_at);

  if (
    !Number.isFinite(age) ||
    age < 0 ||
    age >
      NEWSLETTER_WEEK_EVIDENCE_POLICY
        .maximumEvidenceAgeHours *
      3600000
  ) {
    return null;
  }

  const evidence: NewsletterWeekEvidence = {
    year: row.season,
    week: row.week,

    scheduledEditionDate:
      newsletterLocalDate(now),

    scoringFinal: true,
    sourceVerified: true,
    seasonActive: true,
  };

  const eligibility =
    evaluateForwardOnlyNewsletter({
      requested: evidence,

      activation:
        readNewsletterActivation(),

      evidence,
      now,
    });

  return eligibility.allowed
    ? evidence
    : null;
}

export async function readNewsletterWeekEvidence(
  client: SupabaseClient,
  now = new Date()
): Promise<NewsletterWeekEvidence | null> {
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
    !NEWSLETTER_WEEK_EVIDENCE_POLICY
      .trustedEvidenceWriterVerified ||
    !reference ||
    !newsletterDeliveryWindow(now)
  ) {
    return null;
  }

  try {
    const { data, error } =
      await client
        .from("newsletter_week_evidence")
        .select(
          "season,week,scheduled_edition_date,source_reference,authorization_reference,source_verified,scoring_final,season_active,retrieved_at"
        )
        .eq(
          "scheduled_edition_date",
          newsletterLocalDate(now)
        )
        .eq(
          "authorization_reference",
          reference
        )
        .maybeSingle();

    if (error || !data) {
      return null;
    }

    return validateNewsletterWeekEvidence(
      data,
      reference,
      now
    );

  } catch {
    return null;
  }
}
