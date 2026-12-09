
import "server-only";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  createHistoricalAutomationDatabase,
  type HistoricalAutomationExecutor,
} from "./historical-automation-database";

import {
  executeHistoricalRefresh,
  type HistoricalExecutionTrigger,
  type HistoricalExecutionResult,
} from "./historical-refresh-execution";

import {
  HISTORICAL_REFRESH_SCHEDULE,
} from "./historical-refresh-schedule";

import type {
  HistoricalRefreshDependencies,
} from "./historical-refresh-coordinator";

import type {
  TrophyPublicationExecutor,
} from "./manager-trophy-publication";

export type HistoricalRefreshRuntimeConfiguration = {

  authorizationReference: string;

  commissionerId: string;

  lastCompletedSeason: number;

  automationExecutor:
    HistoricalAutomationExecutor;

  publicationExecutor:
    TrophyPublicationExecutor;

  loadExisting:
    HistoricalRefreshDependencies["loadExisting"];

  loadIncoming:
    HistoricalRefreshDependencies["loadIncoming"];
};

export async function runHistoricalRefreshRuntime(
  trigger: HistoricalExecutionTrigger,
  loadConfiguration?: () => Promise<
    HistoricalRefreshRuntimeConfiguration
  >,
  now: Date = new Date()
): Promise<HistoricalExecutionResult> {

  const policy =
    getHistoricalAccessPolicy();

  if (
    !policy.historicalRecordPublicationAllowed ||
    !HISTORICAL_REFRESH_SCHEDULE.productionEnabled ||
    process.env.HISTORICAL_DATABASE_ENABLED !== "true"
  ) {

    return {

      status: "blocked",

      executionKey: null,

      revision: null,

      issues: [
        "Historical production execution is disabled.",
      ],
    };
  }

  if (!loadConfiguration) {

    return {

      status: "failed",

      executionKey: null,

      revision: null,

      issues: [
        "Historical runtime configuration unavailable.",
      ],
    };
  }

  try {

    const configuration =
      await loadConfiguration();

    const database =
      createHistoricalAutomationDatabase(
        policy.permissions,
        configuration.automationExecutor
      );

    return await executeHistoricalRefresh(

      {

        permissions:
          policy.permissions,

        authorizationReference:
          configuration.authorizationReference,

        commissionerId:
          configuration.commissionerId,

        lastCompletedSeason:
          configuration.lastCompletedSeason,
      },

      trigger,

      {

        loadExisting:
          configuration.loadExisting,

        loadIncoming:
          configuration.loadIncoming,

        loadApprovals:
          database.loadApprovals,

        execute:
          configuration.publicationExecutor,
      },

      database.executionStore,

      now
    );

  } catch {

    return {

      status: "failed",

      executionKey: null,

      revision: null,

      issues: [
        "Historical runtime execution failed.",
      ],
    };
  }
}
