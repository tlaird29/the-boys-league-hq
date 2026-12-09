
import { createHash } from "node:crypto";

import {
  validNewsletterDraftRevision,
} from "./newsletter-draft-revision";

export type NewsletterDeliveryIdentity = {
  year: number;
  week: number;
  draftId: string;
  revision: string;
};

export function validNewsletterDeliveryIdentity(
  value: NewsletterDeliveryIdentity
): boolean {

  return (
    Number.isInteger(value.year) &&
    value.year >= 2020 &&
    value.year <= 2100 &&
    Number.isInteger(value.week) &&
    value.week >= 1 &&
    value.week <= 20 &&
    typeof value.draftId === "string" &&
    value.draftId.trim().length > 0 &&
    value.draftId.length <= 200 &&
    value.revision !== "new" &&
    validNewsletterDraftRevision(
      value.revision
    )
  );
}

export function newsletterDeliveryKey(
  identity: NewsletterDeliveryIdentity
): string {

  if (
    !validNewsletterDeliveryIdentity(
      identity
    )
  ) {

    throw new Error(
      "Invalid newsletter delivery identity."
    );
  }

  const digest =
    createHash("sha256")
      .update(
        JSON.stringify([
          identity.year,
          identity.week,
          identity.draftId,
          identity.revision,
        ])
      )
      .digest("hex");

  return `boys-newsletter-${digest}`;
}

export function newsletterApprovalUrl(
  identity: NewsletterDeliveryIdentity
): string {

  if (
    !validNewsletterDeliveryIdentity(
      identity
    )
  ) {

    throw new Error(
      "Invalid newsletter approval identity."
    );
  }

  const url = new URL(
    "https://the-boys-league-hq.vercel.app/commissioner/newsletters"
  );

  url.searchParams.set(
    "year",
    String(identity.year)
  );

  url.searchParams.set(
    "week",
    String(identity.week)
  );

  url.searchParams.set(
    "revision",
    identity.revision
  );

  return url.toString();
}

export function sameNewsletterDeliveryIdentity(
  first: NewsletterDeliveryIdentity,
  second: NewsletterDeliveryIdentity
): boolean {

  return (
    validNewsletterDeliveryIdentity(first) &&
    validNewsletterDeliveryIdentity(second) &&
    first.year === second.year &&
    first.week === second.week &&
    first.draftId === second.draftId &&
    first.revision === second.revision
  );
}
