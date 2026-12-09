
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  HISTORICAL_REFRESH_SCHEDULE,
} from "./historical-refresh-schedule";

import {
  getHistoricalPublisherDatabaseRuntime,
} from "./historical-publisher-database-runtime";

import {
  createHistoricalRefreshQueue,
} from "./historical-refresh-queue";

import {
  runHistoricalRefreshRuntime,
  type HistoricalRefreshRuntimeConfiguration,
} from "./historical-refresh-runtime";

import {
  orchestrateHistoricalRefresh,
  type HistoricalRefreshOrchestrationResult,
} from "./historical-refresh-orchestrator";

import type {
  HistoricalRefreshDependencies,
} from "./historical-refresh-coordinator";

export type HistoricalScheduledConfiguration = {

  authorizationReference: string;

  commissionerId: string;

  lastCompletedSeason: number;

  loadExisting:
    HistoricalRefreshDependencies["loadExisting"];

  loadIncoming:
    HistoricalRefreshDependencies["loadIncoming"];
};

export async function runScheduledHistoricalRefresh(
  loadConfiguration?: () =>
    Promise<HistoricalScheduledConfiguration>,
  now: Date = new Date()
): Promise<HistoricalRefreshOrchestrationResult> {

  const policy =
    getHistoricalAccessPolicy();

  if (

    !policy.historicalRecordPublicationAllowed ||

    !HISTORICAL_REFRESH_SCHEDULE.productionEnabled ||

    process.env.HISTORICAL_DATABASE_ENABLED !==
      "true"

  ) {

    return {

      status: "blocked",

      scheduled: null,

      queue: null,
    };
  }

  if (!loadConfiguration) {

    return {

      status: "failed",

      scheduled: null,

      queue: null,
    };
  }

  try {

    const database =
      getHistoricalPublisherDatabaseRuntime();

    if (!database) {

      return {

        status: "failed",

        scheduled: null,

        queue: null,
      };
    }

    const configuration =
      await loadConfiguration();

    const runtimeConfiguration:
      HistoricalRefreshRuntimeConfiguration = {

        ...configuration,

        automationExecutor:
          database.automationExecutor,

        publicationExecutor:
          database.publicationExecutor,
      };

    const queue =
      createHistoricalRefreshQueue(

        policy.permissions,

        database.automationExecutor
      );

    return await orchestrateHistoricalRefresh(

      policy.permissions,

      {

        queue,

        execute: trigger =>

          runHistoricalRefreshRuntime(

            trigger,

            async () => runtimeConfiguration,

            now
          ),
      },

      now
    );

  } catch {

    console.error(
      "Scheduled historical refresh failed."
    );

    return {

      status: "failed",

      scheduled: null,

      queue: null,
    };
  }
}
