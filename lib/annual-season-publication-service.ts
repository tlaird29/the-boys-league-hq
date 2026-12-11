import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  prepareAnnualPublication,
  type AnnualPublicationInput,
} from "./annual-season-publication";

export type AuthorizedAnnualPublicationInput =
  Omit<
    AnnualPublicationInput,
    | "publicationAuthorized"
    | "documentaryPublicationAuthorized"
  >;

export function getAnnualPublicationAccess() {
  const historical =
    getHistoricalAccessPolicy();

  return {
    awardStorageAllowed:
      historical.historicalRecordStorageAllowed,

    awardPublicationAllowed:
      historical.historicalRecordPublicationAllowed,

    documentaryProductionAllowed:
      historical.documentaryProductionAllowed,

    documentaryPublicationAllowed:
      historical.documentaryPublicationAllowed,

    automaticImportAllowed:
      historical.automaticHistoricalImportAllowed,

    attributionRequired:
      historical.attributionRequired,

    attributionText:
      historical.attributionText,

    attributionUrl:
      historical.attributionUrl,

    automaticPublicationEnabled: false,
    automaticEmailEnabled: false,
    paidRenderingEnabled: false,
  };
}

export function prepareAuthorizedAnnualPublication(
  input: AuthorizedAnnualPublicationInput
) {
  const access =
    getAnnualPublicationAccess();

  const publication =
    prepareAnnualPublication({
      ...input,

      publicationAuthorized:
        access.awardPublicationAllowed,

      documentaryPublicationAuthorized:
        access.documentaryPublicationAllowed,
    });

  return {
    ...publication,

    access,

    attribution:
      publication.awardsReady ||
      publication.documentaryReady
        ? {
            required:
              access.attributionRequired,
            text:
              access.attributionText,
            url:
              access.attributionUrl,
          }
        : null,

    automaticPublicationEnabled: false,
    databaseWrites: 0,
    emailsSent: 0,
    paidRequests: 0,
  };
}
