
import "server-only";

import { randomUUID } from "node:crypto";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  historicalFinaleExecutionKey,
  validHistoricalFinaleIdentity,
  type HistoricalFinaleExecutionIdentity,
} from "./historical-finale-execution-identity";

export const HISTORICAL_EXECUTION_POLICY =
  Object.freeze({
    databaseExecutionEnabled: false,
    defaultLeaseSeconds: 900,
    maximumLeaseSeconds: 3600,
    automaticRetryEnabled: false,
    uncertainExecutionRetryEnabled: false,
    maximumAutomaticSpendingCents: 0,
  });

export type HistoricalFinaleExecutionClaim = {
  executionKey: string;
  ownerToken: string;
  identity: HistoricalFinaleExecutionIdentity;
};

export function getHistoricalExecutionAccess(
  identity?: HistoricalFinaleExecutionIdentity
) {
  const historical =
    getHistoricalAccessPolicy();

  const configured =
    process.env.HISTORICAL_FINALE_EXECUTION
      === "enabled";

  const authorizationReference =
    process.env
      .HISTORICAL_FINALE_AUTHORIZATION_REFERENCE
      ?.trim() ?? "";

  const documentaryProductionAllowed =
    identity?.action !== "produce-documentary" ||
    historical.documentaryProductionAllowed;

  const documentaryPublicationAllowed =
    identity?.action !==
      "publish-approved-documentary" ||
    historical.documentaryPublicationAllowed;

  return {
    configured,
    authorizationReferencePresent:
      authorizationReference.length > 0,

    historicalStorageAuthorized:
      historical.historicalRecordStorageAllowed,

    historicalPublicationAuthorized:
      historical.historicalRecordPublicationAllowed,

    documentaryProductionAllowed,
    documentaryPublicationAllowed,

    executionAllowed:
      HISTORICAL_EXECUTION_POLICY
        .databaseExecutionEnabled &&
      configured &&
      authorizationReference.length > 0 &&
      historical.historicalRecordStorageAllowed &&
      historical.historicalRecordPublicationAllowed &&
      documentaryProductionAllowed &&
      documentaryPublicationAllowed,

    automaticRetryEnabled: false,
    maximumAutomaticSpendingCents: 0,
  };
}

export async function claimHistoricalFinaleExecution(
  client: SupabaseClient,
  identity: HistoricalFinaleExecutionIdentity
): Promise<{
  status: string;
  claim: HistoricalFinaleExecutionClaim | null;
}> {

  if (!validHistoricalFinaleIdentity(identity)) {
    return {
      status: "invalid",
      claim: null,
    };
  }

  if (
    !getHistoricalExecutionAccess(identity)
      .executionAllowed
  ) {
    return {
      status: "blocked",
      claim: null,
    };
  }

  const executionKey =
    historicalFinaleExecutionKey(identity);

  const ownerToken = randomUUID();

  try {
    const { data, error } = await client.rpc(
      "claim_historical_finale_execution",
      {
        p_execution_key: executionKey,
        p_season: identity.season,
        p_action: identity.action,
        p_input_revision:
          identity.inputRevision,
        p_owner_token: ownerToken,
        p_lease_seconds:
          HISTORICAL_EXECUTION_POLICY
            .defaultLeaseSeconds,
      }
    );

    if (error) {
      return {
        status: "uncertain",
        claim: null,
      };
    }

    if (data !== "claimed") {
      const knownStatuses = [
        "invalid",
        "conflict",
        "already-completed",
        "reconciliation-required",
        "busy",
        "review-required",
      ];

      return {
        status:
          typeof data === "string" &&
          knownStatuses.includes(data)
            ? data
            : "uncertain",
        claim: null,
      };
    }

    return {
      status: "claimed",
      claim: {
        executionKey,
        ownerToken,
        identity: { ...identity },
      },
    };

  } catch {
    return {
      status: "uncertain",
      claim: null,
    };
  }
}

export async function finishHistoricalFinaleExecution(
  client: SupabaseClient,
  input: {
    claim: HistoricalFinaleExecutionClaim;
    status: "completed" | "failed" | "uncertain";
    resultReference?: string;
    failureReason?: string;
  }
) {
  const { claim } = input;

  if (
    !validHistoricalFinaleIdentity(
      claim.identity
    ) ||
    claim.executionKey !==
      historicalFinaleExecutionKey(
        claim.identity
      )
  ) {
    return {
      status: "invalid" as const,
      recorded: false,
    };
  }

  if (
    !getHistoricalExecutionAccess(
      claim.identity
    ).executionAllowed
  ) {
    return {
      status: "blocked" as const,
      recorded: false,
    };
  }

  if (
    input.status === "completed" &&
    (
      !input.resultReference?.trim() ||
      input.resultReference.length > 500
    )
  ) {
    return {
      status: "invalid" as const,
      recorded: false,
    };
  }

  try {
    const { data, error } = await client.rpc(
      "finish_historical_finale_execution",
      {
        p_execution_key:
          claim.executionKey,
        p_owner_token:
          claim.ownerToken,
        p_status:
          input.status,
        p_result_reference:
          input.resultReference ?? null,
        p_failure_reason:
          input.failureReason?.slice(0, 500)
            ?? null,
      }
    );

    if (error || data !== true) {
      return {
        status: "uncertain" as const,
        recorded: false,
      };
    }

    return {
      status: "recorded" as const,
      recorded: true,
    };

  } catch {
    return {
      status: "uncertain" as const,
      recorded: false,
    };
  }
}
