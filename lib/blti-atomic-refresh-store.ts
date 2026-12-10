
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getBltiSnapshotAccess,
} from "./blti-unified-snapshot-store";

import {
  prepareBltiSnapshotRecord,
} from "./blti-unified-snapshot-integrity";

import type {
  BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

export function validBltiExecutionIdentity(
  executionKey: string,
  ownerToken: string,
  season: number
): boolean {

  return (
    Number.isInteger(season) &&
    season >= 2020 &&
    season <= 2100 &&
    /^blti-\d{4}-\d{4}-\d{2}-\d{2}$/
      .test(executionKey) &&
    executionKey.startsWith(
      `blti-${season}-`
    ) &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
      .test(ownerToken)
  );
}

export async function finalizeBltiSnapshot(
  client: SupabaseClient,
  executionKey: string,
  ownerToken: string,
  snapshot: BltiUnifiedSnapshot,
  now = Date.now()
) {

  const access =
    getBltiSnapshotAccess();

  const result = (
    status:
      | "blocked"
      | "stored"
      | "conflict"
      | "uncertain",
    databaseWrites: number | null
  ) => ({
    status,
    databaseWrites,
    officialRulingsEnabled: false,
  });

  if (
    !access.writeAllowed ||
    snapshot.season !== access.season ||
    snapshot.leagueKey !== access.leagueKey ||
    !validBltiExecutionIdentity(
      executionKey,
      ownerToken,
      snapshot.season
    )
  ) {
    return result("blocked", 0);
  }

  let record;

  try {

    record = prepareBltiSnapshotRecord(
      snapshot,
      access.authorizationReference,
      now
    );

  } catch {

    return result("conflict", 0);
  }

  try {

    const { data, error } =
      await client.rpc(
        "finalize_blti_refresh",
        {
          p_execution_key: executionKey,
          p_owner_token: ownerToken,
          p_record: record,
        }
      );

    if (error) {
      return result("uncertain", null);
    }

    if (data !== true) {
      return result("conflict", 0);
    }

    return result("stored", 1);

  } catch {

    return result("uncertain", null);
  }
}
