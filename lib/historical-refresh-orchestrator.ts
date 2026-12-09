
import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import {
  isHistoricalRefreshDue,
} from "./historical-refresh-schedule";

import {
  processHistoricalRefreshQueue,
  type HistoricalQueueProcessingResult,
} from "./historical-refresh-queue-processor";

import type {
  HistoricalRefreshQueue,
} from "./historical-refresh-queue";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

import type {
  HistoricalExecutionTrigger,
  HistoricalExecutionResult,
} from "./historical-refresh-execution";

export type HistoricalRefreshOrchestratorDependencies = {

  queue: HistoricalRefreshQueue;

  execute: (
    trigger: HistoricalExecutionTrigger
  ) => Promise<HistoricalExecutionResult>;
};

export type HistoricalRefreshOrchestrationResult = {

  status:
    | "blocked"
    | "not-due"
    | "completed"
    | "partial"
    | "failed";

  scheduled:
    HistoricalExecutionResult | null;

  queue:
    HistoricalQueueProcessingResult | null;
};

export async function orchestrateHistoricalRefresh(
  permissions: HistoricalPermissions,
  dependencies?: HistoricalRefreshOrchestratorDependencies,
  now: Date = new Date()
): Promise<HistoricalRefreshOrchestrationResult> {

  if (
    !historicalDatabaseAccessAllowed(
      permissions
    )
  ) {

    return {

      status: "blocked",

      scheduled: null,

      queue: null,
    };
  }

  if (!dependencies) {

    return {

      status: "failed",

      scheduled: null,

      queue: null,
    };
  }

  if (!isHistoricalRefreshDue(now)) {

    return {

      status: "not-due",

      scheduled: null,

      queue: null,
    };
  }

  let scheduled:
    HistoricalExecutionResult | null = null;

  let queue:
    HistoricalQueueProcessingResult | null = null;

  try {

    scheduled =
      await dependencies.execute({

        type: "scheduled",
      });

  } catch {

    scheduled = {

      status: "failed",

      executionKey: null,

      revision: null,

      issues: [
        "Scheduled historical refresh failed.",
      ],
    };
  }

  try {

    queue =
      await processHistoricalRefreshQueue(

        permissions,

        dependencies
      );

  } catch {

    return {

      status: "failed",

      scheduled,

      queue: null,
    };
  }

  const scheduledComplete =

    scheduled.status === "published" ||

    scheduled.status === "unchanged" ||

    scheduled.status === "duplicate";

  if (
    scheduled.status === "failed" &&

    queue.status === "failed"
  ) {

    return {

      status: "failed",

      scheduled,

      queue,
    };
  }

  return {

    status:
      scheduledComplete &&
      queue.status === "completed"

        ? "completed"

        : "partial",

    scheduled,

    queue,
  };
}
