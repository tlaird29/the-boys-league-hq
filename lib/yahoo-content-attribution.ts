
import {
  YAHOO_ATTRIBUTION,
  YAHOO_ATTRIBUTION_SURFACES,
  type YahooAttributionSurface,
} from "./yahoo-attribution-policy";

export type ContentDataOrigin =
  | "yahoo-derived"
  | "mixed"
  | "independent"
  | "unknown";

export type ContentAttributionInput = {
  surface: YahooAttributionSurface;
  origin: ContentDataOrigin;
};

export function buildContentAttribution(
  input: ContentAttributionInput
) {
  const validSurface =
    YAHOO_ATTRIBUTION_SURFACES.includes(
      input.surface
    );

  const validOrigin = [
    "yahoo-derived",
    "mixed",
    "independent",
    "unknown",
  ].includes(input.origin);

  const sourceVerified =
    validOrigin &&
    input.origin !== "unknown";

  const yahooCreditRequired =
    input.origin === "yahoo-derived" ||
    input.origin === "mixed";

  const independent =
    input.origin === "independent";

  const ready =
    validSurface && sourceVerified;

  const text = !ready
    ? null
    : yahooCreditRequired
      ? YAHOO_ATTRIBUTION.attributionText
      : null;

  return {
    surface: input.surface,
    origin: input.origin,

    status: ready
      ? "prepared" as const
      : "blocked" as const,

    yahooCreditRequired:
      ready && yahooCreditRequired,

    independentSource:
      ready && independent,

    sourceVerified,

    attributionText: text,

    attributionUrl:
      text
        ? YAHOO_ATTRIBUTION.providerUrl
        : null,

    independenceNotice:
      ready
        ? YAHOO_ATTRIBUTION.independenceNotice
        : null,

    independentSourceCreditsRequired:
      ready &&
      (
        input.origin === "mixed" ||
        input.origin === "independent"
      ),

    officialLogoIncluded: false,

    publicationAuthorized: false,

    productionComplianceVerified: false,
  };
}

export function buildNewsletterAttribution(
  origin: ContentDataOrigin
) {
  const credit = buildContentAttribution({
    surface: "newsletter",
    origin,
  });

  const plainText =
    credit.attributionText
      ? [
          credit.attributionText,
          credit.attributionUrl,
          credit.independenceNotice,
        ].filter(Boolean).join("\n")
      : credit.independenceNotice;

  return {
    ...credit,
    plainText,
    placement: "newsletter-footer",
    articleBodyModified: false,
  };
}

export function buildDocumentaryAttribution(
  origin: ContentDataOrigin
) {
  const credit = buildContentAttribution({
    surface: "documentary",
    origin,
  });

  return {
    ...credit,

    placement: "closing-scene",

    proposedMinimumDisplaySeconds: 5,

    includeInExistingRuntime: true,

    targetRuntimeSeconds: 120,

    extendRuntime: false,

    renderingPerformed: false,
  };
}

export function buildDownloadAttribution(
  origin: ContentDataOrigin
) {
  const credit = buildContentAttribution({
    surface: "download",
    origin,
  });

  return {
    ...credit,

    placement: "document-footer",

    embeddedInExport: false,
  };
}

export function buildTradeHubAttribution(
  origin: ContentDataOrigin
) {
  const credit = buildContentAttribution({
    surface: "trade-hub",
    origin,
  });

  return {
    ...credit,

    valuationEngine:
      "Boys League Trade Index (BLTI)",

    valuationMethodologyIndependent: true,

    yahooEndorsementClaimed: false,

    sourceSpecificCreditsRequired: true,
  };
}
