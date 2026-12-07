
import "server-only";

import {
  getHistoricalAccessPolicy,
  assertHistoricalAccessFor,
} from "./historical-access-policy";

import {
  yahooAccessToken,
} from "./yahoo";

import {
  createYahooRequestSession,
} from "./yahoo-request";

import {
  buildHistoricalCollectionPlan,
  allocateHistoricalSeasonBudget,
} from "./historical-collection-plan";

import {
  createHistoricalSeasonCollector,
} from "./historical-season-collector";

import {
  createHistoricalIngestionLoader,
  type HistoricalIngestionIdentityEvidence,
} from "./historical-ingestion-loader";

import {
  prepareProductionHistoricalSource,
  type ProductionHistoricalResult,
} from "./production-historical-source";

export type ProductionHistoricalIntegrationOptions = {
  commissionerUserId: string;

  throughSeason: number;

  verifiedCutoffs:
    Readonly<Record<number, number>>;

  identities:
    HistoricalIngestionIdentityEvidence;

  maximumTotalRequests: number;
};

export type ProductionHistoricalIntegrationResult =
  ProductionHistoricalResult & {
    requestsUsed: number;
    seasonsCollected: number;
    historicalDataPersisted: false;
  };

export async function runProductionHistoricalIntegration(
  options: ProductionHistoricalIntegrationOptions
): Promise<ProductionHistoricalIntegrationResult> {

  let requestsUsed = 0;
  let seasonsCollected = 0;

  const policy =
    getHistoricalAccessPolicy();

  function failure(
    status:
      | "authorization-required"
      | "source-unavailable"
      | "needs-review",
    issues: string[]
  ): ProductionHistoricalIntegrationResult {
    return {
      status,
      sourceLoaded: false,
      verified: false,
      processing: null,
      issues,
      publicationAuthorized: false,
      requestsUsed,
      seasonsCollected,
      historicalDataPersisted: false,
    };
  }

  // No authentication, token refresh,
  // collection or processing before
  // the authorization check.

  if (
    !policy.automaticHistoricalImportAllowed
  ) {
    return failure(
      "authorization-required",
      [
        "Production historical integration is not authorized.",
      ]
    );
  }

  if (
    typeof options.commissionerUserId !== "string" ||
    !options.commissionerUserId.trim()
  ) {
    return failure(
      "needs-review",
      [
        "Verified commissioner identity is required.",
      ]
    );
  }

  let plan:
    ReturnType<
      typeof buildHistoricalCollectionPlan
    >;

  try {
    plan = buildHistoricalCollectionPlan(
      options.throughSeason,
      options.verifiedCutoffs,
      options.maximumTotalRequests
    );

    if (
      options.identities
        .verifiedManagerIdentities.length === 0
    ) {
      throw new Error(
        "Verified manager identities are required."
      );
    }

    for (const season of plan.seasons) {
      const matches =
        options.identities
          .verifiedLeagueIdentities
          .filter(
            identity =>
              identity.season === season.season &&
              identity.leagueKey === season.leagueKey
          );

      if (matches.length !== 1) {
        throw new Error(
          `Verified league identity required for ${season.season}.`
        );
      }
    }

  } catch {
    return failure(
      "needs-review",
      [
        "Historical collection plan or identity evidence is incomplete.",
      ]
    );
  }

  try {
    assertHistoricalAccessFor([
      "personal-retrieval",
      "historical-retention",
      "automatic-import",
    ]);

    const token =
      await yahooAccessToken(
        options.commissionerUserId
      );

    const loader =
      createHistoricalIngestionLoader({

        permissions:
          policy.permissions,

        identities:
          options.identities,

        collectSeason: async input => {

          assertHistoricalAccessFor([
            "personal-retrieval",
            "historical-retention",
            "automatic-import",
          ]);

          const remaining =
            options.maximumTotalRequests -
            requestsUsed;

          const seasonBudget =
            allocateHistoricalSeasonBudget(
              plan,
              input.season,
              remaining
            );

          const session =
            createYahooRequestSession(
              token,
              seasonBudget
            );

          const collector =
            createHistoricalSeasonCollector({

              permissions:
                policy.permissions,

              maximumRequests:
                seasonBudget,

              verifiedCutoffs:
                options.verifiedCutoffs,

              request: path =>
                session.request(path),
            });

          try {
            const source =
              await collector(input);

            seasonsCollected++;

            return source;

          } finally {

            // Count actual HTTP attempts,
            // including coordinator retries.

            requestsUsed +=
              session.getUsage().requests;
          }
        },
      });

    const result =
      await prepareProductionHistoricalSource(
        options.throughSeason,
        loader
      );

    return {
      ...result,
      requestsUsed,
      seasonsCollected,
      historicalDataPersisted: false,
    };

  } catch {
    return failure(
      "source-unavailable",
      [
        "Production historical integration could not be completed.",
      ]
    );
  }
}
