
import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

import type {
  HistoricalRefreshQueue,
  HistoricalRefreshRequest,
} from "./historical-refresh-queue";

import type {
  HistoricalExecutionTrigger,
  HistoricalExecutionResult,
} from "./historical-refresh-execution";

export const HISTORICAL_QUEUE_POLICY =
  Object.freeze({

    maximumRequestsPerRun: 2,

    maximumProcessingMilliseconds: 25000,

    commissionerApprovalRequired: false,
  });

export type HistoricalQueueProcessingResult = {

  status:
    | "blocked"
    | "completed"
    | "partial"
    | "failed";

  pending: number;

  attempted: number;

  completed: number;

  deferred: number;

  failures: number;
};

export type HistoricalQueueDependencies = {

  queue: HistoricalRefreshQueue;

  execute: (
    trigger: HistoricalExecutionTrigger
  ) => Promise<HistoricalExecutionResult>;
};

export async function processHistoricalRefreshQueue(
  permissions: HistoricalPermissions,
  dependencies?: HistoricalQueueDependencies
): Promise<HistoricalQueueProcessingResult> {

  const result:
    HistoricalQueueProcessingResult = {

      status: "completed",

      pending: 0,

      attempted: 0,

      completed: 0,

      deferred: 0,

      failures: 0,
    };

  if (
    !historicalDatabaseAccessAllowed(
      permissions
    )
  ) {

    return {

      ...result,

      status: "blocked",
    };
  }

  if (!dependencies) {

    return {

      ...result,

      status: "failed",
    };
  }

  const startedAt =
    Date.now();

  let pending:
    readonly HistoricalRefreshRequest[];

  try {

    pending =
      await dependencies.queue.loadPending();

  } catch {

    return {

      ...result,

      status: "failed",

      failures: 1,
    };
  }

  result.pending =
    pending.length;

  for (const request of pending) {

    if (
      result.attempted >=
        HISTORICAL_QUEUE_POLICY
          .maximumRequestsPerRun ||

      Date.now() - startedAt >=
        HISTORICAL_QUEUE_POLICY
          .maximumProcessingMilliseconds
    ) {

      break;
    }

    result.attempted += 1;

    try {

      // Reconcile publication that succeeded
      // before queue completion was recorded.

      if (
        await dependencies.queue.complete(
          request
        )
      ) {

        result.completed += 1;

        continue;
      }

      const execution =
        await dependencies.execute({

          type: "award-approved",

          season: request.season,

          revision: request.revision,

          fingerprint: request.fingerprint,
        });

      if (
        execution.status === "published" ||
        execution.status === "unchanged" ||
        execution.status === "duplicate"
      ) {

        const completed =
          await dependencies.queue.complete(
            request
          );

        if (completed) {

          result.completed += 1;
        }

      } else if (
        execution.status === "failed"
      ) {

        result.failures += 1;
      }

    } catch {

      result.failures += 1;
    }
  }

  result.deferred =
    result.pending - result.completed;

  if (
    result.failures > 0 ||
    result.deferred > 0
  ) {

    result.status = "partial";
  }

  return result;
}
