
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

export function getNewsletterAuthorization() {
  const { permissions } =
    getHistoricalAccessPolicy();

  const processingAuthorized =
    permissions.personalRetrieval &&
    permissions.historicalRetention &&
    permissions.aiProcessing;

  const deliveryAuthorized =
    processingAuthorized &&
    permissions.automaticImport &&
    permissions.newsletterDelivery &&
    permissions.leaguePublication;

  const publicationAuthorized =
    deliveryAuthorized &&
    permissions.leaguePublication;

  // Keep production execution locked
  // until trusted draft provenance and
  // version-specific approval are implemented.

  const verifiedDraftIntegration = false;

  return {
    processingAuthorized,

    deliveryAuthorized,

    publicationAuthorized,

    verifiedDraftIntegration,

    regenerationEnabled:
      processingAuthorized &&
      verifiedDraftIntegration,

    deliveryEnabled:
      deliveryAuthorized &&
      verifiedDraftIntegration,

    publicationEnabled:
      publicationAuthorized &&
      verifiedDraftIntegration,

    manualEditingEnabled: true,

    commissionerApprovalRequired: true,

    message:
      "Live newsletter processing remains " +
      "locked pending authorization, verified " +
      "draft provenance and approval safeguards.",
  };
}
