
import "server-only";

import {
  randomUUID,
} from "node:crypto";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getBltiSnapshotAccess,
} from "./blti-unified-snapshot-store";

export const BLTI_EXECUTION_POLICY =
  Object.freeze({
    leaseMinutes: 15,
    maximumAttempts: 3,
    table: "blti_refresh_execution",
    officialRulingsEnabled: false,
  });

export function createBltiExecutionStore(
  client: SupabaseClient
) {
  const ownerToken = randomUUID();

  const owned = new Set<string>();

  function authorized() {
    return getBltiSnapshotAccess()
      .writeAllowed;
  }

  async function claim(
    key: string
  ): Promise<boolean> {
    if (
      !authorized() ||
      owned.has(key) ||
      !/^blti-\d{4}-\d{4}-\d{2}-\d{2}$/
        .test(key)
    ) {
      return false;
    }

    const { data, error } =
      await client.rpc(
        "claim_blti_refresh",
        {
          p_execution_key: key,
          p_owner_token: ownerToken,
        }
      );

    if (error) {
      throw new Error(
        "Unable to claim valuation refresh."
      );
    }

    if (data === true) {
      owned.add(key);
      return true;
    }

    return false;
  }

  async function finish(
    key: string,
    successful: boolean
  ): Promise<void> {
    if (!owned.has(key)) {
      throw new Error(
        "Refresh execution is not owned."
      );
    }

    const { data, error } =
      await client.rpc(
        "finish_blti_refresh",
        {
          p_execution_key: key,
          p_owner_token: ownerToken,
          p_successful: successful,
        }
      );

    if (error || data !== true) {
      throw new Error(
        "Unable to finalize valuation refresh."
      );
    }

    owned.delete(key);
  }

  async function lastSuccessfulRefresh(
    season: number
  ): Promise<string | null> {
    if (
      !authorized() ||
      !Number.isInteger(season) ||
      season < 2020 ||
      season > 2100
    ) {
      return null;
    }

    const { data, error } =
      await client
        .from(BLTI_EXECUTION_POLICY.table)
        .select("completed_at")
        .like(
          "execution_key",
          `blti-${season}-%`
        )
        .eq("status", "completed")
        .order("completed_at", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

    if (error) {
      throw new Error(
        "Unable to retrieve refresh history."
      );
    }

    return data?.completed_at ?? null;
  }

  return {
    claim,
    finish,
    lastSuccessfulRefresh,
  };
}
