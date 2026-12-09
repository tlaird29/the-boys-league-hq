
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  HISTORICAL_REFRESH_SCHEDULE,
} from "./historical-refresh-schedule";

import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import type {
  HistoricalScheduledConfiguration,
} from "./historical-scheduled-runtime";

import type {
  HistoricalRefreshDependencies,
} from "./historical-refresh-coordinator";

export type HistoricalScheduledDataProviders = {

  loadExisting:
    HistoricalRefreshDependencies["loadExisting"];

  loadIncoming:
    HistoricalRefreshDependencies["loadIncoming"];

  getLastCompletedSeason:
    () => Promise<number>;
};

export async function loadHistoricalScheduledConfiguration(
  providers?: HistoricalScheduledDataProviders
): Promise<HistoricalScheduledConfiguration> {

  const policy =
    getHistoricalAccessPolicy();

  if (

    !policy.historicalRecordPublicationAllowed ||

    !historicalDatabaseAccessAllowed(
      policy.permissions
    ) ||

    !HISTORICAL_REFRESH_SCHEDULE.productionEnabled ||

    process.env.HISTORICAL_DATABASE_ENABLED !==
      "true"

  ) {

    throw new Error(
      "Historical production configuration is disabled."
    );
  }

  if (!providers) {

    throw new Error(
      "Verified historical data providers unavailable."
    );
  }

  const authorizationReference =
    process.env.HISTORICAL_AUTHORIZATION_REFERENCE
      ?.trim();

  const commissionerId =
    process.env.HISTORICAL_COMMISSIONER_ID
      ?.trim();

  if (
    !authorizationReference ||
    !commissionerId
  ) {

    throw new Error(
      "Historical authorization configuration unavailable."
    );
  }

  const lastCompletedSeason =
    await providers.getLastCompletedSeason();

  if (

    !Number.isInteger(lastCompletedSeason) ||

    lastCompletedSeason < 2020 ||

    lastCompletedSeason > 2100

  ) {

    throw new Error(
      "Invalid completed season configuration."
    );
  }

  return {

    authorizationReference,

    commissionerId,

    lastCompletedSeason,

    loadExisting:
      providers.loadExisting,

    loadIncoming:
      providers.loadIncoming,
  };
}
