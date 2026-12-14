
export const NEWSLETTER_FORWARD_ONLY_POLICY = Object.freeze({
  historicalBackfillEnabled: false,
  missedEditionBackfillEnabled: false,
  historicalNewsletterGenerationEnabled: false,
  historicalStatisticsEnabled: true,
  historicalAwardsEnabled: true,
  historicalArchivesEnabled: true,
  historicalDocumentariesEnabled: true,
  preserveExistingEditions: true,
  commissionerApprovalRequired: true,
});

export type NewsletterWeek = {
  year: number;
  week: number;
};

export type NewsletterActivation = NewsletterWeek & {
  activatedAt: string;
};

export type NewsletterWeekEvidence = NewsletterWeek & {
  scheduledEditionDate: string;
  scoringFinal: boolean;
  sourceVerified: boolean;
  seasonActive: boolean;
};

export function validNewsletterWeek(
  value: NewsletterWeek
): boolean {
  return (
    Number.isInteger(value.year) &&
    value.year >= 2020 &&
    value.year <= 2100 &&
    Number.isInteger(value.week) &&
    value.week >= 1 &&
    value.week <= 20
  );
}

export function compareNewsletterWeeks(
  first: NewsletterWeek,
  second: NewsletterWeek
): number {
  return (
    first.year - second.year ||
    first.week - second.week
  );
}

export function newsletterBoiseDate(
  date: Date
): string {
  const parts = new Intl.DateTimeFormat(
    "en-US",
    {
      timeZone: "America/Boise",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const part = (type: string) =>
    parts.find(value => value.type === type)?.value;

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function readNewsletterActivation():
  NewsletterActivation | null {

  const year = process.env.NEWSLETTER_FIRST_SEASON;
  const week = process.env.NEWSLETTER_FIRST_WEEK;
  const activatedAt =
    process.env.NEWSLETTER_ACTIVATED_AT;

  if (
    !year ||
    !week ||
    !activatedAt ||
    !/^\d{4}$/.test(year) ||
    !/^\d{1,2}$/.test(week)
  ) {
    return null;
  }

  const activation = {
    year: Number(year),
    week: Number(week),
    activatedAt,
  };

  if (
    !validNewsletterWeek(activation) ||
    !Number.isFinite(
      Date.parse(activation.activatedAt)
    )
  ) {
    return null;
  }

  return activation;
}

export function evaluateForwardOnlyNewsletter(
  input: {
    requested: NewsletterWeek;
    activation: NewsletterActivation | null;
    evidence: NewsletterWeekEvidence | null;
    now: Date;
  }
): {
  allowed: boolean;
  reason: string;
} {
  const {
    requested,
    activation,
    evidence,
    now,
  } = input;

  const blocked = (reason: string) => ({
    allowed: false,
    reason,
  });

  if (
    !Number.isFinite(now.getTime()) ||
    !validNewsletterWeek(requested)
  ) {
    return blocked("Invalid newsletter identity.");
  }

  if (
    !activation ||
    !validNewsletterWeek(activation) ||
    !Number.isFinite(
      Date.parse(activation.activatedAt)
    )
  ) {
    return blocked(
      "Newsletter activation cutoff is not configured."
    );
  }

  if (
    now.getTime() <
    Date.parse(activation.activatedAt)
  ) {
    return blocked(
      "Newsletter activation has not started."
    );
  }

  if (
    compareNewsletterWeeks(
      requested,
      activation
    ) < 0
  ) {
    return blocked(
      "Historical newsletter backfill is prohibited."
    );
  }

  if (
    !evidence ||
    !validNewsletterWeek(evidence) ||
    evidence.sourceVerified !== true ||
    evidence.scoringFinal !== true ||
    evidence.seasonActive !== true
  ) {
    return blocked(
      "Verified current-week evidence is required."
    );
  }

  if (
    compareNewsletterWeeks(
      requested,
      evidence
    ) !== 0
  ) {
    return blocked(
      "Only the current eligible edition may be generated."
    );
  }

  const today = newsletterBoiseDate(now);

  const weekday = new Intl.DateTimeFormat(
    "en-US",
    {
      timeZone: "America/Boise",
      weekday: "long",
    }
  ).format(now);

  if (
    weekday !== "Wednesday" ||
    evidence.scheduledEditionDate !== today
  ) {
    return blocked(
      "Missed or unscheduled editions cannot be backfilled."
    );
  }

  return {
    allowed: true,
    reason: "Current scheduled edition is eligible.",
  };
}
