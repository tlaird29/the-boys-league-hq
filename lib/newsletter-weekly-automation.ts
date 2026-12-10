
import "server-only";

import {
  getNewsletterAuthorization,
} from "./newsletter-authorization";

import {
  runScheduledNewsletterDelivery,
  type ScheduledDeliveryResult,
} from "./newsletter-scheduled-delivery";

import {
  newsletterDeliveryWindow,
} from "./newsletter-scheduled-selection";

export async function runWeeklyNewsletterAutomation(
  now = new Date()
) {

  const authorization =
    getNewsletterAuthorization();

  const blockers: string[] = [];

  if (!authorization.processingAuthorized) {
    blockers.push(
      "Newsletter processing authorization is required."
    );
  }

  if (!authorization.verifiedDraftIntegration) {
    blockers.push(
      "Verified draft provenance is required."
    );
  }

  if (!authorization.deliveryEnabled) {
    blockers.push(
      "Production delivery is disabled."
    );
  }

  if (
    process.env.NEWSLETTER_SCHEDULED_DELIVERY
      !== "enabled"
  ) {
    blockers.push(
      "Scheduled delivery configuration is disabled."
    );
  }

  const base = {
    commissionerApprovalRequired: true,
    automaticPublicationPerformed: false,
    recipient: "Commissioner only",
  };

  if (blockers.length > 0) {
    return {
      ...base,
      status: "blocked",
      blockers,
      delivery: null,
      providerRequests: 0,
      emailsAccepted: 0,
      deliveryConfirmed: false,
    };
  }

  if (!newsletterDeliveryWindow(now)) {
    return {
      ...base,
      status: "outside-window",
      blockers: [],
      delivery: null,
      providerRequests: 0,
      emailsAccepted: 0,
      deliveryConfirmed: false,
    };
  }

  let delivery: ScheduledDeliveryResult;

  try {
    delivery =
      await runScheduledNewsletterDelivery(now);
  } catch {
    return {
      ...base,
      status: "failed",
      blockers: [
        "Weekly newsletter execution failed.",
      ],
      delivery: null,
      providerRequests: null,
      emailsAccepted: null,
      deliveryConfirmed: false,
    };
  }

  return {
    ...base,
    status: delivery.status,
    blockers: delivery.blockers,
    delivery,
    providerRequests:
      delivery.delivery?.result?.providerRequests ??
      (delivery.status === "failed" ? null : 0),
    emailsAccepted:
      delivery.delivery?.result?.emailsAccepted ??
      (delivery.status === "failed" ? null : 0),
    deliveryConfirmed:
      delivery.delivery?.result?.deliveryConfirmed ??
      false,
  };
}
