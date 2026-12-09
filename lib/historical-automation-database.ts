
import type {
  HistoricalExecutionStore,
} from "./historical-refresh-execution";

import type {
  HistoricalAwardApproval,
} from "./historical-award-approval-evidence";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

import {
  historicalDatabaseAccessAllowed,
} from "./historical-private-database";

export const HISTORICAL_AUTOMATION_QUERIES =
  Object.freeze({

    claim:
      "SELECT public.claim_historical_refresh($1::text, $2::uuid) AS claimed",

    finish:
      "SELECT public.finish_historical_refresh($1::text, $2::uuid, $3::text, $4::bigint) AS finished",

    approvals:
      "SELECT public.read_historical_award_approvals() AS approvals",

    recordApproval:
      "SELECT public.record_historical_award_approval($1::integer, $2::bigint, $3::text, $4::text) AS recorded",
  });

export type HistoricalAutomationExecutor = (
  statement: string,
  parameters: readonly unknown[]
) => Promise<{
  rows: readonly Record<string, unknown>[];
}>;

export type HistoricalApprovalWriter = {

  record: (
    season: number,
    revision: number,
    fingerprint: string,
    commissionerId: string
  ) => Promise<boolean>;
};

function readSingleValue(
  response: {
    rows: readonly Record<string, unknown>[];
  },
  key: string
): unknown {

  if (
    !response ||
    !Array.isArray(response.rows) ||
    response.rows.length !== 1 ||
    !response.rows[0] ||
    !Object.prototype.hasOwnProperty.call(
      response.rows[0],
      key
    )
  ) {

    throw new Error(
      "Invalid historical database response."
    );
  }

  return response.rows[0][key];
}

function readBoolean(
  response: {
    rows: readonly Record<string, unknown>[];
  },
  key: string
): boolean {

  const value =
    readSingleValue(response, key);

  if (typeof value !== "boolean") {

    throw new Error(
      "Invalid historical execution response."
    );
  }

  return value;
}

function validApproval(
  value: unknown
): value is HistoricalAwardApproval {

  if (
    !value ||
    typeof value !== "object"
  ) {

    return false;
  }

  const approval =
    value as Partial<HistoricalAwardApproval>;

  return (

    typeof approval.season === "number" &&
    Number.isInteger(approval.season) &&
    approval.season >= 2020 &&
    approval.season <= 2100 &&

    typeof approval.revision === "number" &&
    Number.isSafeInteger(approval.revision) &&
    approval.revision > 0 &&

    typeof approval.fingerprint === "string" &&
    /^[a-f0-9]{64}$/.test(
      approval.fingerprint
    ) &&

    typeof approval.approvedBy === "string" &&
    approval.approvedBy.trim().length > 0 &&

    typeof approval.approvedAt === "string" &&
    Number.isFinite(
      Date.parse(approval.approvedAt)
    ) &&

    (
      approval.status === "approved" ||
      approval.status === "revoked"
    )
  );
}

export function createHistoricalAutomationDatabase(
  permissions: HistoricalPermissions,
  execute: HistoricalAutomationExecutor
) {

  function assertAuthorized() {

    if (
      !historicalDatabaseAccessAllowed(
        permissions
      )
    ) {

      throw new Error(
        "Historical automation is unauthorized."
      );
    }
  }

  const executionStore:
    HistoricalExecutionStore = {

      claim: async (key, token) => {

        assertAuthorized();

        const response =
          await execute(
            HISTORICAL_AUTOMATION_QUERIES.claim,
            [key, token]
          );

        return readBoolean(
          response,
          "claimed"
        );
      },

      finish: async (
        key,
        token,
        status,
        revision
      ) => {

        assertAuthorized();

        const response =
          await execute(
            HISTORICAL_AUTOMATION_QUERIES.finish,
            [
              key,
              token,
              status,
              revision,
            ]
          );

        return readBoolean(
          response,
          "finished"
        );
      },
    };

  async function loadApprovals():
    Promise<readonly HistoricalAwardApproval[]> {

    assertAuthorized();

    const response =
      await execute(
        HISTORICAL_AUTOMATION_QUERIES.approvals,
        []
      );

    const approvals =
      readSingleValue(
        response,
        "approvals"
      );

    if (
      !Array.isArray(approvals) ||
      !approvals.every(validApproval)
    ) {

      throw new Error(
        "Invalid historical approval evidence."
      );
    }

    return approvals;
  }

  return {

    executionStore,

    loadApprovals,
  };
}

export function createHistoricalApprovalWriter(
  permissions: HistoricalPermissions,
  execute: HistoricalAutomationExecutor
): HistoricalApprovalWriter {

  return {

    record: async (
      season,
      revision,
      fingerprint,
      commissionerId
    ) => {

      if (
        !historicalDatabaseAccessAllowed(
          permissions
        )
      ) {

        throw new Error(
          "Historical approval storage is unauthorized."
        );
      }

      if (
        !Number.isInteger(season) ||
        season < 2020 ||
        season > 2100 ||
        !Number.isSafeInteger(revision) ||
        revision <= 0 ||
        !/^[a-f0-9]{64}$/.test(fingerprint) ||
        !commissionerId.trim()
      ) {

        throw new Error(
          "Invalid award approval evidence."
        );
      }

      const response =
        await execute(
          HISTORICAL_AUTOMATION_QUERIES.recordApproval,
          [
            season,
            revision,
            fingerprint,
            commissionerId,
          ]
        );

      return readBoolean(
        response,
        "recorded"
      );
    },
  };
}
