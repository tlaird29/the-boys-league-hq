
import {
  randomUUID,
} from "node:crypto";

import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import {
  runHistoricalRefresh,
  type HistoricalRefreshInput,
  type HistoricalRefreshDependencies,
  type HistoricalRefreshResult,
} from "./historical-refresh-coordinator";

import {
  getDailyHistoricalRefreshKey,
  getAwardApprovalRefreshKey,
  isHistoricalRefreshDue,
} from "./historical-refresh-schedule";

export type HistoricalExecutionStore = {

  claim: (
    key: string,
    token: string
  ) => Promise<boolean>;

  finish: (
    key: string,
    token: string,
    status: HistoricalRefreshResult["status"],
    revision: number | null
  ) => Promise<boolean>;
};

export type HistoricalExecutionTrigger =
  | {
      type: "scheduled";
    }
  | {
      type: "award-approved";
      season: number;
      revision: number;
      fingerprint: string;
    };

export type HistoricalExecutionResult = {

  status:
    | HistoricalRefreshResult["status"]
    | "duplicate"
    | "not-due";

  executionKey: string | null;

  revision: number | null;

  issues: string[];
};

export async function executeHistoricalRefresh(
  input: HistoricalRefreshInput,
  trigger: HistoricalExecutionTrigger,
  dependencies?: HistoricalRefreshDependencies,
  store?: HistoricalExecutionStore,
  now: Date = new Date()
): Promise<HistoricalExecutionResult> {

  if (
    !historicalDatabaseAccessAllowed(
      input.permissions
    )
  ) {

    return {
      status: "blocked",
      executionKey: null,
      revision: null,
      issues: [
        "Historical execution is unauthorized.",
      ],
    };
  }

  if (!dependencies || !store) {

    return {
      status: "failed",
      executionKey: null,
      revision: null,
      issues: [
        "Historical execution is not configured.",
      ],
    };
  }

  let key: string | null = null;

  try {

    if (
      trigger.type === "scheduled" &&
      !isHistoricalRefreshDue(now)
    ) {

      return {
        status: "not-due",
        executionKey: null,
        revision: null,
        issues: [],
      };
    }

    key =
      trigger.type === "scheduled"

        ? getDailyHistoricalRefreshKey(now)

        : getAwardApprovalRefreshKey(
            trigger.season,
            trigger.revision,
            trigger.fingerprint
          );

    const token =
      randomUUID();

    const claimed =
      await store.claim(key, token);

    if (!claimed) {

      return {
        status: "duplicate",
        executionKey: key,
        revision: null,
        issues: [],
      };
    }

    const result =
      await runHistoricalRefresh(
        input,
        dependencies
      );

    const finished =
      await store.finish(
        key,
        token,
        result.status,
        result.revision
      );

    if (!finished) {

      return {
        status: "failed",
        executionKey: key,
        revision: result.revision,
        issues: [
          "Execution completion could not be recorded.",
          "Publication may already have occurred.",
        ],
      };
    }

    return {

      ...result,

      executionKey: key,
    };

  } catch {

    return {
      status: "failed",
      executionKey: key,
      revision: null,
      issues: [
        "Historical execution failed.",
      ],
    };
  }
}
