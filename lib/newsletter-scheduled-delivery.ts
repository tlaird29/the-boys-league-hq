
import "server-only";

import {
  db,
} from "./yahoo";

import {
  getNewsletterDeliveryServiceReadiness,
  runNewsletterDeliveryService,
  type NewsletterDeliveryServiceResult,
} from "./newsletter-delivery-service";

import {
  createTrustedNewsletterDraftLoader,
} from "./newsletter-trusted-draft-loader";

import {
  sameNewsletterDeliveryIdentity,
} from "./newsletter-delivery-identity";

import {
  newsletterLocalDate,
  newsletterDeliveryWindow,
  selectScheduledNewsletter,
  type ScheduledNewsletterCandidate,
} from "./newsletter-scheduled-selection";

import {
  readNewsletterActivation,
} from "./newsletter-forward-only";

import {
  readNewsletterWeekEvidence,
} from "./newsletter-week-evidence-reader";

export type ScheduledDeliveryResult = {
  status:
    | "blocked"
    | "outside-window"
    | "no-candidate"
    | "ambiguous"
    | "ineligible"
    | "completed"
    | "failed";

  deliveryDate: string | null;

  blockers: string[];

  delivery:
    NewsletterDeliveryServiceResult | null;

  automaticPublicationPerformed: false;
};

function outcome(
  status: ScheduledDeliveryResult["status"],
  deliveryDate: string | null = null,
  blockers: string[] = [],
  delivery:
    NewsletterDeliveryServiceResult | null = null
): ScheduledDeliveryResult {
  return {
    status,
    deliveryDate,
    blockers,
    delivery,
    automaticPublicationPerformed: false,
  };
}

export async function runScheduledNewsletterDelivery(
  now = new Date()
): Promise<ScheduledDeliveryResult> {
  const readiness =
    getNewsletterDeliveryServiceReadiness();

  if (
    !readiness.ready ||
    process.env.NEWSLETTER_SCHEDULED_DELIVERY
      !== "enabled"
  ) {
    return outcome(
      "blocked",
      null,
      [
        ...readiness.blockers,
        ...(
          process.env.NEWSLETTER_SCHEDULED_DELIVERY
            !== "enabled"
            ? ["Scheduled delivery is disabled."]
            : []
        ),
      ]
    );
  }

  if (!newsletterDeliveryWindow(now)) {
    return outcome("outside-window");
  }

  const deliveryDate =
    newsletterLocalDate(now);

  const activation =
    readNewsletterActivation();

  if (!activation) {
    return outcome(
      "blocked",
      deliveryDate,
      [
        "Newsletter activation cutoff is not configured.",
      ]
    );
  }

  try {
    const client = db();

    const evidence =
      await readNewsletterWeekEvidence(
        client,
        now
      );

    if (!evidence) {
      return outcome(
        "blocked",
        deliveryDate,
        [
          "Verified current-week newsletter evidence is unavailable.",
        ]
      );
    }

    const { data, error } =
      await client
        .from("newsletter_execution_records")
        .select(
          "season,week,draft_id,revision,source_verified,scoring_final,article_validated,delivery_status,scheduled_delivery_date"
        )
        .eq(
          "scheduled_delivery_date",
          deliveryDate
        )
        .limit(2);

    if (error) {
      return outcome(
        "failed",
        deliveryDate,
        ["Scheduled execution lookup failed."]
      );
    }

    const candidates:
      ScheduledNewsletterCandidate[] =
      (data ?? []).map(record => ({
        identity: {
          year: record.season,
          week: record.week,
          draftId: record.draft_id,
          revision: record.revision,
        },

        deliveryDate:
          record.scheduled_delivery_date,

        sourceVerified:
          record.source_verified,

        scoringFinal:
          record.scoring_final,

        articleValidated:
          record.article_validated,

        deliveryStatus:
          record.delivery_status,
      }));

    const selected =
      selectScheduledNewsletter(
        candidates,
        now,
        {
          activation,
          evidence,
        }
      );

    if (selected.status !== "ready") {
      return outcome(
        selected.status,
        deliveryDate
      );
    }

    const expected =
      selected.identity;

    const loadDraft =
      createTrustedNewsletterDraftLoader(
        client,
        {
          year: expected.year,
          week: expected.week,
        }
      );

    const delivery =
      await runNewsletterDeliveryService(
        async () => {
          const draft =
            await loadDraft();

          if (
            !draft ||
            !sameNewsletterDeliveryIdentity(
              expected,
              draft.identity
            )
          ) {
            return null;
          }

          return draft;
        }
      );

    if (delivery.status === "blocked") {
      return outcome(
        "blocked",
        deliveryDate,
        delivery.blockers,
        delivery
      );
    }

    if (
      delivery.status !== "completed" ||
      !delivery.result
    ) {
      return outcome(
        "failed",
        deliveryDate,
        delivery.blockers,
        delivery
      );
    }

    if (
      delivery.result.status === "accepted" &&
      delivery.result.receiptRecorded
    ) {
      return outcome(
        "completed",
        deliveryDate,
        [],
        delivery
      );
    }

    if (
      delivery.result.status === "no-candidate"
    ) {
      return outcome(
        "no-candidate",
        deliveryDate,
        [],
        delivery
      );
    }

    if (
      delivery.result.status === "ineligible" ||
      delivery.result.status === "stale" ||
      delivery.result.status === "already-claimed"
    ) {
      return outcome(
        "ineligible",
        deliveryDate,
        [
          "The scheduled revision is no longer eligible for delivery.",
        ],
        delivery
      );
    }

    return outcome(
      "failed",
      deliveryDate,
      [
        "Delivery did not complete. Review execution status before retrying.",
      ],
      delivery
    );

  } catch {
    return outcome(
      "failed",
      deliveryDate,
      ["Scheduled newsletter execution failed."]
    );
  }
}
