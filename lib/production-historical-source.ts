
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import type {
  HistoricalSourceLoader,
} from "./historical-source-adapter";

import type {
  processHistoricalLeague,
} from "./historical-processing";

import {
  reconcileHistoricalSource,
} from "./historical-reconciliation-coordinator";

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

  const result =
    await reconcileHistoricalSource({

      throughSeason,

      permissions:
        policy.permissions,

      loader,
    });

  return {
    status:
      result.status,

    sourceLoaded:
      result.sourceLoaded,

    verified:
      result.verified,

    processing:
      result.processing,

    issues:
      result.issues,

    publicationAuthorized: false,
  };
}
