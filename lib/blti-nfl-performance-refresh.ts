import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  loadBltiNflPerformance,
} from "./blti-nfl-performance-service";

export const BLTI_PERFORMANCE_REFRESH_POLICY =
  Object.freeze({
    refreshHours: 20,
    staleAfterHours: 48,
    minimumIdentityCoverage: 90,
    automaticPeriodDiscoveryVerified: false,
    officialRulingsEnabled: false,
  });

export async function refreshBltiNflPerformance(
  season: number,
  throughWeek: number
) {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  const blocked = (reason: string) => ({
    status: "blocked",
    reason,
    databaseWrites: 0,
    officialRulingsEnabled: false,
  });

  if (!url || !key) {
    return blocked(
      "Database configuration unavailable."
    );
  }

  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek > (season === 2020 ? 17 : 18)
  ) {
    return blocked(
      "Invalid NFL performance period."
    );
  }

  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  try {
    const {
      data: previous,
      error: readError,
    } = await client
      .from("blti_nfl_performance")
      .select(
        "retrieved_at, player_count"
      )
      .eq("source", "nflverse")
      .eq("season", season)
      .eq("through_week", throughWeek)
      .maybeSingle();

    if (readError) {
      return blocked(
        "Performance storage unavailable."
      );
    }

    if (previous) {
      const age =
        Date.now() -
        Date.parse(previous.retrieved_at);

      if (
        age >= 0 &&
        age <
          BLTI_PERFORMANCE_REFRESH_POLICY
            .refreshHours * 3600000
      ) {
        return {
          status: "not-due",
          season,
          throughWeek,
          playerCount: previous.player_count,
          databaseWrites: 0,
          officialRulingsEnabled: false,
        };
      }
    }

    const snapshot =
      await loadBltiNflPerformance(
        season,
        throughWeek
      );

    if (
      snapshot.status !== "experimental"
    ) {
      return {
        status: "unavailable",
        reason: snapshot.reason,
        databaseWrites: 0,
        previousSnapshotPreserved: true,
        officialRulingsEnabled: false,
      };
    }

    if (
      snapshot.identityCoveragePercent <
        BLTI_PERFORMANCE_REFRESH_POLICY
          .minimumIdentityCoverage ||
      snapshot.playerCount < 1 ||
      (
        previous &&
        snapshot.playerCount <
          previous.player_count * 0.90
      )
    ) {
      return {
        status: "rejected",
        reason:
          "Performance coverage below required threshold.",
        databaseWrites: 0,
        previousSnapshotPreserved: true,
        officialRulingsEnabled: false,
      };
    }

    const {
      data: saved,
      error: writeError,
    } = await client.rpc(
      "blti_save_nfl_performance",
      {
        p_season: season,
        p_through_week: throughWeek,
        p_retrieved_at:
          snapshot.retrievedAt,
        p_source_last_modified:
          snapshot.sourceLastModified,
        p_identity_coverage:
          snapshot.identityCoveragePercent,
        p_payload: snapshot,
      }
    );

    if (writeError) {
      throw new Error(
        "Performance snapshot storage failed."
      );
    }

    return {
      status:
        saved === true
          ? "completed"
          : "not-replaced",
      source: "nflverse",
      season,
      throughWeek,
      playerCount:
        snapshot.playerCount,
      identityCoveragePercent:
        snapshot.identityCoveragePercent,
      retrievedAt:
        snapshot.retrievedAt,
      databaseWrites:
        saved === true ? 1 : 0,
      yahooConnectionRequired: false,
      valuationsUpdated: false,
      officialRulingsEnabled: false,
    };
  } catch {
    return {
      status: "failed",
      reason:
        "NFL performance refresh failed.",
      databaseWrites: 0,
      officialRulingsEnabled: false,
    };
  }
}