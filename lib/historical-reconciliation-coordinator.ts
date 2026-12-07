
import {
  loadHistoricalSource,
  type HistoricalSourceLoader,
  type HistoricalSourcePermissions,
} from "./historical-source-adapter";

import {
  processHistoricalLeague,
} from "./historical-processing";

export type HistoricalReconciliationOptions = {
  throughSeason: number;

  permissions:
    HistoricalSourcePermissions & {
      automaticImport: boolean;
    };

  loader?: HistoricalSourceLoader;
};

export type HistoricalReconciliationResult = {
  status:
    | "authorization-required"
    | "source-unavailable"
    | "needs-review"
    | "verified";

  verified: boolean;

  sourceLoaded: boolean;

  seasonsPrepared: number;

  issues: string[];

  processing:
    ReturnType<
      typeof processHistoricalLeague
    > | null;

  publicationAuthorized: false;
};

export async function reconcileHistoricalSource(
  options: HistoricalReconciliationOptions
): Promise<HistoricalReconciliationResult> {

  function failure(
    status:
      | "authorization-required"
      | "source-unavailable"
      | "needs-review",

    issues: string[],

    sourceLoaded = false,

    seasonsPrepared = 0

  ): HistoricalReconciliationResult {

    return {
      status,
      verified: false,
      sourceLoaded,
      seasonsPrepared,
      issues: [...new Set(issues)],
      processing: null,
      publicationAuthorized: false,
    };
  }

  if (
    options.permissions.personalRetrieval !== true ||
    options.permissions.historicalRetention !== true ||
    options.permissions.automaticImport !== true
  ) {
    return failure(
      "authorization-required",
      [
        "Historical reconciliation is not authorized.",
      ]
    );
  }

  const source =
    await loadHistoricalSource({
      throughSeason:
        options.throughSeason,

      permissions:
        options.permissions,

      loader:
        options.loader,
    });

  if (source.status !== "loaded") {
    return failure(
      source.status,
      source.issues
    );
  }

  try {
    const processing =
      processHistoricalLeague(
        source.input
      );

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
              issue =>
                `${report.season}: ${issue}`
            )
        ),

        ...(
          processing.pipeline?.reports.flatMap(
            report =>
              report.issues.map(
                issue =>
                  `${report.season}: ${issue}`
              )
          ) ?? []
        ),
      ];

      return failure(
        "needs-review",

        issues.length > 0
          ? issues
          : [
              "Historical reconciliation did not produce verified records.",
            ],

        true,

        processing.seasonsPrepared
      );
    }

    return {
      status: "verified",

      verified: true,

      sourceLoaded: true,

      seasonsPrepared:
        processing.seasonsPrepared,

      issues: [],

      processing,

      publicationAuthorized: false,
    };

  } catch {
    return failure(
      "needs-review",
      [
        "Historical reconciliation failed.",
      ],
      true
    );
  }
}
