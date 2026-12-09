
import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

import type {
  HistoricalAutomationExecutor,
} from "./historical-automation-database";

export const HISTORICAL_QUEUE_QUERIES =
  Object.freeze({

    pending:
      "SELECT public.read_pending_historical_refreshes() AS pending",

    complete:
      "SELECT public.complete_historical_refresh_request($1::integer, $2::bigint, $3::text) AS completed",
  });

export type HistoricalRefreshRequest = {

  season: number;

  revision: number;

  fingerprint: string;
};

export type HistoricalRefreshQueue = {

  loadPending:
    () => Promise<readonly HistoricalRefreshRequest[]>;

  complete:
    (request: HistoricalRefreshRequest) =>
      Promise<boolean>;
};

export function isHistoricalRefreshRequest(
  value: unknown
): value is HistoricalRefreshRequest {

  if (
    !value ||
    typeof value !== "object"
  ) {

    return false;
  }

  const request =
    value as Partial<HistoricalRefreshRequest>;

  return (

    typeof request.season === "number" &&
    Number.isInteger(request.season) &&
    request.season >= 2020 &&
    request.season <= 2100 &&

    typeof request.revision === "number" &&
    Number.isSafeInteger(request.revision) &&
    request.revision > 0 &&

    typeof request.fingerprint === "string" &&
    /^[a-f0-9]{64}$/.test(
      request.fingerprint
    )
  );
}

export function createHistoricalRefreshQueue(
  permissions: HistoricalPermissions,
  execute: HistoricalAutomationExecutor
): HistoricalRefreshQueue {

  function assertAuthorized() {

    if (
      !historicalDatabaseAccessAllowed(
        permissions
      )
    ) {

      throw new Error(
        "Historical refresh queue is unauthorized."
      );
    }
  }

  return {

    loadPending: async () => {

      assertAuthorized();

      const response =
        await execute(
          HISTORICAL_QUEUE_QUERIES.pending,
          []
        );

      const pending =
        response.rows[0]?.pending;

      if (
        response.rows.length !== 1 ||
        !Array.isArray(pending) ||
        !pending.every(
          isHistoricalRefreshRequest
        )
      ) {

        throw new Error(
          "Invalid historical refresh queue."
        );
      }

      const keys =
        new Set<string>();

      for (const request of pending) {

        const key =
          `${request.season}:${request.revision}`;

        if (keys.has(key)) {

          throw new Error(
            "Duplicate historical refresh request."
          );
        }

        keys.add(key);
      }

      return pending;
    },

    complete: async request => {

      assertAuthorized();

      if (
        !isHistoricalRefreshRequest(request)
      ) {

        throw new Error(
          "Invalid historical refresh request."
        );
      }

      const response =
        await execute(
          HISTORICAL_QUEUE_QUERIES.complete,
          [
            request.season,
            request.revision,
            request.fingerprint,
          ]
        );

      const completed =
        response.rows[0]?.completed;

      if (
        response.rows.length !== 1 ||
        typeof completed !== "boolean"
      ) {

        throw new Error(
          "Invalid queue completion response."
        );
      }

      return completed;
    },
  };
}
