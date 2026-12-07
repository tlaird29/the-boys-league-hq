
import "server-only";

export type HistoricalAccessAction =
  | "personal-retrieval"
  | "historical-retention"
  | "calculated-statistics-retention"
  | "historical-record-storage"
  | "historical-record-publication"
  | "ai-processing"
  | "league-publication"
  | "automatic-import"
  | "newsletter-delivery"
  | "documentary-production"
  | "commercial-use";

export type HistoricalPermissions = {
  personalRetrieval: boolean;
  historicalRetention: boolean;
  calculatedStatisticsRetention: boolean;
  aiProcessing: boolean;
  leaguePublication: boolean;
  automaticImport: boolean;
  newsletterDelivery: boolean;
  documentaryProduction: boolean;
  commercialUse: boolean;
};

const AUTHORIZATION: Readonly<HistoricalPermissions> =
  Object.freeze({
    personalRetrieval: false,
    historicalRetention: false,
    calculatedStatisticsRetention: false,
    aiProcessing: false,
    leaguePublication: false,
    automaticImport: false,
    newsletterDelivery: false,
    documentaryProduction: false,
    commercialUse: false,
  });

export function getHistoricalAccessPolicy() {
  const permissions: HistoricalPermissions = {
    ...AUTHORIZATION,
  };

  const automaticHistoricalImportAllowed =
    permissions.personalRetrieval &&
    permissions.historicalRetention &&
    permissions.automaticImport;

  const historicalRecordStorageAllowed =
    automaticHistoricalImportAllowed &&
    permissions.calculatedStatisticsRetention;

  const historicalRecordPublicationAllowed =
    historicalRecordStorageAllowed &&
    permissions.leaguePublication;

  const automaticNewsletterAllowed =
    permissions.personalRetrieval &&
    permissions.aiProcessing &&
    permissions.newsletterDelivery &&
    permissions.leaguePublication;

  const documentaryProductionAllowed =
    permissions.personalRetrieval &&
    permissions.historicalRetention &&
    permissions.aiProcessing &&
    permissions.documentaryProduction;

  const documentaryPublicationAllowed =
    documentaryProductionAllowed &&
    permissions.leaguePublication;

  return {
    permissions,

    fictionalTestingAllowed: true,

    automaticHistoricalImportAllowed,

    historicalRecordStorageAllowed,

    historicalRecordPublicationAllowed,

    automaticNewsletterAllowed,

    documentaryProductionAllowed,

    documentaryPublicationAllowed,

    commercialUseAllowed:
      permissions.commercialUse,

    attributionRequired: true,

    attributionText:
      "Fantasy data provided by Yahoo Fantasy",

    attributionUrl:
      "https://fantasy.yahoo.com/",

    authorizationReviewRequired: true,

    apiConnectionDoesNotGrantPublication:
      true,

    mode: "fictional-only" as const,

    reason:
      "Live historical processing remains disabled " +
      "pending authorization and source verification.",
  };
}

export function assertHistoricalAccess(
  action: HistoricalAccessAction
): void {
  const policy =
    getHistoricalAccessPolicy();

  const { permissions } = policy;

  const allowed: Record<
    HistoricalAccessAction,
    boolean
  > = {
    "personal-retrieval":
      permissions.personalRetrieval,

    "historical-retention":
      permissions.historicalRetention,

    "calculated-statistics-retention":
      permissions.calculatedStatisticsRetention,

    "historical-record-storage":
      policy.historicalRecordStorageAllowed,

    "historical-record-publication":
      policy.historicalRecordPublicationAllowed,

    "ai-processing":
      permissions.aiProcessing,

    "league-publication":
      permissions.leaguePublication,

    "automatic-import":
      policy.automaticHistoricalImportAllowed,

    "newsletter-delivery":
      policy.automaticNewsletterAllowed,

    "documentary-production":
      policy.documentaryProductionAllowed,

    "commercial-use":
      permissions.commercialUse,
  };

  if (allowed[action] !== true) {
    throw new Error(
      `Historical access denied: ${action}.`
    );
  }
}

export function assertHistoricalAccessFor(
  actions: readonly HistoricalAccessAction[]
): void {
  for (const action of actions) {
    assertHistoricalAccess(action);
  }
}
