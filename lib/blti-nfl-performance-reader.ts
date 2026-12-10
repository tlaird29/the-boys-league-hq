import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  validateStoredPerformance,
} from "./blti-nfl-performance-validation";

export async function readBltiNflPerformance(
  season: number,
  throughWeek: number
) {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    season,
    throughWeek,
    players: [],
    officialRulingsEnabled: false,
  });

  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek >
      (season === 2020 ? 17 : 18)
  ) {
    return unavailable(
      "Invalid performance period."
    );
  }

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return unavailable(
      "Database configuration unavailable."
    );
  }

  const client = createClient(
    url,
    key,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );

  try {
    const {
      data,
      error,
    } = await client
      .from("blti_nfl_performance")
      .select(
        [
          "source",
          "season",
          "through_week",
          "retrieved_at",
          "source_last_modified",
          "player_count",
          "identity_coverage",
          "payload",
        ].join(",")
      )
      .eq("source", "nflverse")
      .eq("season", season)
      .eq("through_week", throughWeek)
      .maybeSingle();

    if (error || !data) {
      return unavailable(
        "Performance snapshot not available."
      );
    }

    const row = data as unknown as {
      source: string;
      season: number;
      through_week: number;
      retrieved_at: string;
      source_last_modified: string | null;
      player_count: number;
      identity_coverage: number;
      payload: unknown;
    };

    const validation =
      validateStoredPerformance(
        row.payload,
        season,
        throughWeek
      );

    if (!validation.valid) {
      return {
        ...unavailable(
          "Stored performance validation failed."
        ),
        issues: validation.issues,
      };
    }

    const snapshot =
      validation.snapshot;

    if (
      row.player_count !==
        snapshot.playerCount ||
      Number(row.identity_coverage) !==
        snapshot.identityCoveragePercent ||
      Date.parse(row.retrieved_at) !==
        Date.parse(snapshot.retrievedAt)
    ) {
      return unavailable(
        "Stored snapshot metadata mismatch."
      );
    }

    return {
      status:
        validation.stale
          ? "stale" as const
          : "experimental" as const,
      source: "nflverse",
      season,
      throughWeek,
      retrievedAt:
        snapshot.retrievedAt,
      sourceLastModified:
        row.source_last_modified,
      ageHours:
        validation.ageHours,
      playerCount:
        snapshot.playerCount,
      identityCoveragePercent:
        snapshot.identityCoveragePercent,
      positionCounts:
        validation.positionCounts,
      players:
        snapshot.players,
      yahooConnectionRequired: false,
      statisticsCoverageVerified: false,
      projectionsVerified: false,
      valuationsVerified: false,
      officialRulingsEnabled: false,
    };
  } catch {
    return unavailable(
      "Performance database retrieval failed."
    );
  }
}