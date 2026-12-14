
export const YAHOO_ATTRIBUTION = Object.freeze({
  provider: "Yahoo Fantasy",

  attributionText:
    "Fantasy data provided by Yahoo Fantasy",

  providerUrl:
    "https://fantasy.yahoo.com/",

  developerUrl:
    "https://sports.yahoo.com/developer/",

  officialLogoUrl:
    "https://763445962456-brand-assets.s3.us-west-2.amazonaws.com/brandwebsite/s3fs-public/Yahoo_Fantasy.svg",

  officialLogoAlt:
    "Yahoo Fantasy",

  independenceNotice:
    "The Boys League HQ is an independent fantasy league website and is not affiliated with or endorsed by Yahoo.",

  officialBrandingRequirementsVerified: true,

  officialLogoVerified: false,

  expandedDataUsageAuthorizationVerified: false,
});

export const YAHOO_BRANDING_REQUIREMENTS =
  Object.freeze({
    officialLogoRequired: true,
    exactAttributionTextRequired: true,
    providerLinkRequired: true,
    preserveOriginalColors: true,
    preserveOriginalProportions: true,
    preserveOriginalOrientation: true,
    animationAllowed: false,
    graphicalEffectsAllowed: false,
    logoModificationAllowed: false,
    combinedBrandingAllowed: false,
  });

export type YahooAttributionSurface =
  | "website"
  | "newsletter"
  | "historical-records"
  | "annual-awards"
  | "season-archive"
  | "documentary"
  | "download"
  | "trade-hub";

export const YAHOO_ATTRIBUTION_SURFACES:
  readonly YahooAttributionSurface[] =
  Object.freeze([
    "website",
    "newsletter",
    "historical-records",
    "annual-awards",
    "season-archive",
    "documentary",
    "download",
    "trade-hub",
  ]);

export function getYahooAttributionStatus() {
  return {
    provider: YAHOO_ATTRIBUTION.provider,

    websiteAttributionConfigured: true,

    centralizedAttributionImplemented: true,

    officialBrandingRequirementsVerified:
      YAHOO_ATTRIBUTION
        .officialBrandingRequirementsVerified,

    officialLogoConfigured: true,

    officialLogoVerified:
      YAHOO_ATTRIBUTION
        .officialLogoVerified,

    expandedDataUsageAuthorizationVerified:
      YAHOO_ATTRIBUTION
        .expandedDataUsageAuthorizationVerified,

    newsletterIntegrationVerified: false,

    documentaryIntegrationVerified: false,

    downloadIntegrationVerified: false,

    attributionGrantsDataUsagePermission: false,

    productionComplianceVerified: false,
  };
}
