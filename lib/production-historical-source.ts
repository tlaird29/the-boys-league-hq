
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  loadHistoricalSource,
  type HistoricalSourceLoader,
} from "./historical-source-adapter";

import {
  processHistoricalLeague,
} from "./historical-processing";

export type ProductionHistoricalResult = {
  status:
    | "authorization-required"
    | "source-unavailable"
    | "needs-review"
    | "verified";

  sourceLoaded: boolean;
  verified: boolean;

  processing:
    ReturnType<
      typeof processHistoricalLeague
    > | null;

  issues: string[];

  publicationAuthorized: false;
};

export async function prepareProductionHistoricalSource(
  throughSeason: number,
  loader?: HistoricalSourceLoader
): Promise<ProductionHistoricalResult> {

  const policy =
    getHistoricalAccessPolicy();

  const source =
    await loadHistoricalSource({
      throughSeason,
      permissions: policy.permissions,
      loader,
    });

  if (source.status !== "loaded") {
    return {
      status: source.status,
      sourceLoaded: false,
      verified: false,
      processing: null,
      issues: source.issues,
      publicationAuthorized: false,
    };
  }

  try {
    const processing =
      processHistoricalLeague(source.input);

    if (
      !processing.verified ||
      !processing.pipeline?.verified ||
      !processing.records
    ) {
      const issues = [
        ...processing.issues,

        ...processing.preparationReports.flatMap(
          report =>
            report.issues.map(
              issue => `${report.season}: ${issue}`
            )
        ),

        ...(processing.pipeline?.reports.flatMap(
          report =>
            report.issues.map(
              issue => `${report.season}: ${issue}`
            )
        ) ?? []),
      ];

      return {
        status: "needs-review",
        sourceLoaded: true,
        verified: false,
        processing: null,
        issues: [...new Set(issues)],
        publicationAuthorized: false,
      };
    }

    return {
      status: "verified",
      sourceLoaded: true,
      verified: true,
      processing,
      issues: [],
      publicationAuthorized: false,
    };

  } catch {
    return {
      status: "needs-review",
      sourceLoaded: true,
      verified: false,
      processing: null,
      issues: [
        "Historical source processing failed.",
      ],
      publicationAuthorized: false,
    };
  }
}
