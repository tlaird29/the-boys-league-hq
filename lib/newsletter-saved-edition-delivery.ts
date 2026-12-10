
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
  validNewsletterDraftSelection,
  type NewsletterDraftSelection,
} from "./newsletter-trusted-draft-loader";

export async function deliverSavedNewsletterEdition(
  selection: NewsletterDraftSelection
): Promise<NewsletterDeliveryServiceResult> {

  if (
    !validNewsletterDraftSelection(selection)
  ) {
    return {
      status: "unconfigured",
      result: null,
      blockers: [
        "A valid newsletter season and week are required.",
      ],
      productionActivated: false,
      publicationPerformed: false,
    };
  }

  const readiness =
    getNewsletterDeliveryServiceReadiness();

  if (!readiness.ready) {
    return {
      status: "blocked",
      result: null,
      blockers: readiness.blockers,
      productionActivated: false,
      publicationPerformed: false,
    };
  }

  try {

    const client = db();

    const loadDraft =
      createTrustedNewsletterDraftLoader(
        client,
        selection
      );

    return await runNewsletterDeliveryService(
      loadDraft
    );

  } catch {

    return {
      status: "failed",
      result: null,
      blockers: [
        "Saved newsletter delivery could not complete.",
      ],
      productionActivated: false,
      publicationPerformed: false,
    };
  }
}
