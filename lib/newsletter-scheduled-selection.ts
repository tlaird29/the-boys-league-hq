
import {
  validNewsletterDeliveryIdentity,
  type NewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  evaluateForwardOnlyNewsletter,
  readNewsletterActivation,
  type NewsletterActivation,
  type NewsletterWeekEvidence,
} from "./newsletter-forward-only";

export const NEWSLETTER_SCHEDULE = Object.freeze({
  timezone: "America/Boise",
  weekday: "Wednesday",
  cron: "0 16 * * 3",
  earliestLocalHour: 9,
  latestLocalHour: 11,
});

export type ScheduledNewsletterCandidate = {
  identity: NewsletterDeliveryIdentity;
  deliveryDate: string;
  sourceVerified: boolean;
  scoringFinal: boolean;
  articleValidated: boolean;
  deliveryStatus: string;
};

export type ScheduledNewsletterEligibility = {
  activation: NewsletterActivation | null;
  evidence: NewsletterWeekEvidence | null;
};

export function newsletterLocalDate(
  now: Date
): string {

  const parts =
    new Intl.DateTimeFormat("en-US", {
      timeZone: NEWSLETTER_SCHEDULE.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);

  const part = (type: string) =>
    parts.find(item => item.type === type)?.value;

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function newsletterDeliveryWindow(
  now: Date
): boolean {

  if (!Number.isFinite(now.getTime())) {
    return false;
  }

  const parts =
    new Intl.DateTimeFormat("en-US", {
      timeZone: NEWSLETTER_SCHEDULE.timezone,
      weekday: "long",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);

  const weekday =
    parts.find(item => item.type === "weekday")?.value;

  const hour = Number(
    parts.find(item => item.type === "hour")?.value
  );

  return (
    weekday === NEWSLETTER_SCHEDULE.weekday &&
    hour >= NEWSLETTER_SCHEDULE.earliestLocalHour &&
    hour < NEWSLETTER_SCHEDULE.latestLocalHour
  );
}

export type ScheduledNewsletterSelection =
  | {
      status: "ready";
      identity: NewsletterDeliveryIdentity;
    }
  | {
      status:
        | "outside-window"
        | "no-candidate"
        | "ambiguous"
        | "ineligible";
      identity: null;
    };

export function selectScheduledNewsletter(
  candidates: readonly ScheduledNewsletterCandidate[],
  now: Date,
  eligibility?: ScheduledNewsletterEligibility
): ScheduledNewsletterSelection {

  if (!newsletterDeliveryWindow(now)) {
    return {
      status: "outside-window",
      identity: null,
    };
  }

  const date = newsletterLocalDate(now);

  const matching = candidates.filter(
    candidate =>
      candidate.deliveryDate === date
  );

  if (matching.length === 0) {
    return {
      status: "no-candidate",
      identity: null,
    };
  }

  if (matching.length !== 1) {
    return {
      status: "ambiguous",
      identity: null,
    };
  }

  const candidate = matching[0];

  if (
    !validNewsletterDeliveryIdentity(
      candidate.identity
    ) ||
    candidate.sourceVerified !== true ||
    candidate.scoringFinal !== true ||
    candidate.articleValidated !== true ||
    candidate.deliveryStatus !== "pending"
  ) {
    return {
      status: "ineligible",
      identity: null,
    };
  }

  const forwardOnly =
    evaluateForwardOnlyNewsletter({
      requested: candidate.identity,
      activation:
        eligibility?.activation ??
        readNewsletterActivation(),
      evidence:
        eligibility?.evidence ?? null,
      now,
    });

  if (!forwardOnly.allowed) {
    return {
      status: "ineligible",
      identity: null,
    };
  }

  return {
    status: "ready",
    identity: {
      ...candidate.identity,
    },
  };
}
