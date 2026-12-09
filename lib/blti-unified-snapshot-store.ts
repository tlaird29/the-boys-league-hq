
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  prepareBltiSnapshotRecord,
  verifyBltiStoredSnapshot,
  type BltiStoredSnapshot,
} from "./blti-unified-snapshot-integrity";

import type {
  BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

export const BLTI_SNAPSHOT_STORAGE_POLICY =
  Object.freeze({
    table: "blti_unified_snapshots",
    maximumAgeHours: 48,
    providerAuthorizationVerified: false,
    retentionAuthorizationVerified: false,
    automaticWritesEnabled: false,
    publicReadsEnabled: false,
    officialRulingsEnabled: false,
  });

export function getBltiSnapshotAccess() {
  const historical =
    getHistoricalAccessPolicy();

  const authorizationReference =
    process.env.BLTI_AUTHORIZATION_REFERENCE
      ?.trim() ?? "";

  const leagueKey =
    process.env.BLTI_CURRENT_LEAGUE_KEY
      ?.trim() ?? "";

  const season = Number(
    process.env.BLTI_CURRENT_SEASON ?? ""
  );

  const configured =
    authorizationReference.length > 0 &&
    leagueKey.length > 0 &&
    Number.isInteger(season) &&
    season >= 2020 &&
    season <= 2100;

  const authorized =
    configured &&
    historical.historicalRecordStorageAllowed &&
    historical.historicalRecordPublicationAllowed &&
    BLTI_SNAPSHOT_STORAGE_POLICY
      .providerAuthorizationVerified &&
    BLTI_SNAPSHOT_STORAGE_POLICY
      .retentionAuthorizationVerified;

  return {
    season,
    leagueKey,
    authorizationReference,

    readAllowed:
      authorized &&
      BLTI_SNAPSHOT_STORAGE_POLICY
        .publicReadsEnabled &&
      process.env.BLTI_SNAPSHOT_READS ===
        "enabled",

    writeAllowed:
      authorized &&
      BLTI_SNAPSHOT_STORAGE_POLICY
        .automaticWritesEnabled &&
      process.env.BLTI_SNAPSHOT_WRITES ===
        "enabled",

    officialRulingsEnabled: false,
  };
}

export async function readLatestBltiSnapshot(
  client: SupabaseClient,
  now = Date.now()
): Promise<BltiUnifiedSnapshot | null> {
  const access =
    getBltiSnapshotAccess();

  if (!access.readAllowed) {
    return null;
  }

  try {
    const earliest = new Date(
      now - 48 * 3600000
    ).toISOString();

    const latest =
      new Date(now).toISOString();

    const { data, error } =
      await client
        .from(
          BLTI_SNAPSHOT_STORAGE_POLICY.table
        )
        .select("*")
        .eq("season", access.season)
        .eq("league_key", access.leagueKey)
        .eq(
          "source_authorization_reference",
          access.authorizationReference
        )
        .gte("calculated_at", earliest)
        .lte("calculated_at", latest)
        .order("calculated_at", {
          ascending: false,
        })
        .order("snapshot_id", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

    if (error || !data) {
      return null;
    }

    return verifyBltiStoredSnapshot(
      data as BltiStoredSnapshot,
      access.season,
      access.leagueKey,
      access.authorizationReference,
      now
    );

  } catch {
    return null;
  }
}

export async function storeBltiUnifiedSnapshot(
  client: SupabaseClient,
  snapshot: BltiUnifiedSnapshot,
  now = Date.now()
) {
  const access =
    getBltiSnapshotAccess();

  if (
    !access.writeAllowed ||
    snapshot.season !== access.season ||
    snapshot.leagueKey !== access.leagueKey
  ) {
    return {
      status: "blocked" as const,
      databaseWrites: 0,
      officialRulingsEnabled: false,
    };
  }

  try {
    const record =
      prepareBltiSnapshotRecord(
        snapshot,
        access.authorizationReference,
        now
      );

    const { error } =
      await client
        .from(
          BLTI_SNAPSHOT_STORAGE_POLICY.table
        )
        .insert(record);

    if (error) {
      return {
        status: "failed" as const,
        databaseWrites: 0,
        officialRulingsEnabled: false,
      };
    }

    return {
      status: "stored" as const,
      databaseWrites: 1,
      officialRulingsEnabled: false,
    };

  } catch {
    return {
      status: "failed" as const,
      databaseWrites: 0,
      officialRulingsEnabled: false,
    };
  }
}
