
import "server-only";

import {
  createClient,
} from "@supabase/supabase-js";

import {
  validateBltiValuationSnapshot,
} from "./blti-valuation-snapshot-validation";

import {
  verifyBltiSeasonSnapshot,
} from "./blti-annual-season-policy";

import type {
  HubValuationEvidence,
} from "./blti-hub-valuation-integration";

type SnapshotPlayer =
  HubValuationEvidence["players"][number];

function isSnapshotPlayer(
  value: unknown
): value is SnapshotPlayer {
  if (
    !value ||
    typeof value !== "object"
  ) {
    return false;
  }

  const player =
    value as Record<string, unknown>;

  return (
    typeof player.id === "string" &&
    player.id.trim().length > 0 &&
    typeof player.position === "string" &&
    [
      "QB",
      "RB",
      "WR",
      "TE",
      "K",
      "DEF",
    ].includes(player.position) &&
    (
      player.grade === null ||
      (
        typeof player.grade === "number" &&
        Number.isFinite(player.grade) &&
        player.grade >= 0 &&
        player.grade <= 99.9
      )
    )
  );
}

export async function readBltiValuationSnapshot() {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    players: [] as SnapshotPlayer[],
    officialRulingsEnabled: false,
  });

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return unavailable(
      "Database configuration unavailable."
    );
  }

  try {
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

    const {
      data,
      error,
    } = await client
      .from("blti_experimental_valuations")
      .select(
        "season,through_week,calculated_at,player_count,valued_player_count,payload"
      )
      .eq("source", "blti")
      .maybeSingle();

    if (error || !data) {
      return unavailable(
        "Stored BLTI valuations unavailable."
      );
    }

    const validation =
      validateBltiValuationSnapshot(
        data.payload
      );

    if (!validation.valid) {
      return unavailable(
        validation.reason
      );
    }

    if (
      validation.season !== data.season ||
      validation.throughWeek !== data.through_week ||
      validation.playerCount !== data.player_count ||
      validation.valuedPlayerCount !==
        data.valued_player_count ||
      Date.parse(validation.calculatedAt) !==
        Date.parse(data.calculated_at)
    ) {
      return unavailable(
        "Snapshot metadata mismatch."
      );
    }

    const seasonValidation =
      verifyBltiSeasonSnapshot({
        season: validation.season,
        throughWeek: validation.throughWeek,
        calculatedAt: validation.calculatedAt,
      });

    if (!seasonValidation.seasonMatches) {
      return unavailable(
        "New-season valuations are pending. Previous-season grades cannot be reused."
      );
    }

    if (
      validation.stale ||
      !seasonValidation.fresh
    ) {
      return unavailable(
        "Stored BLTI valuations require refreshing."
      );
    }

    if (!seasonValidation.valid) {
      return unavailable(
        "Current-season valuation verification failed."
      );
    }

    const storedPlayers =
      validation.payload.players;

    if (
      !Array.isArray(storedPlayers) ||
      !storedPlayers.every(isSnapshotPlayer)
    ) {
      return unavailable(
        "Stored player valuation records are invalid."
      );
    }

    const players: SnapshotPlayer[] =
      storedPlayers;

    return {
      ...validation.payload,

      status: "experimental" as const,

      season: validation.season,

      throughWeek: validation.throughWeek,

      calculatedAt: validation.calculatedAt,

      playerCount: validation.playerCount,

      valuedPlayerCount:
        validation.valuedPlayerCount,

      players,

      ageHours: validation.ageHours,

      deliverySource: "stored-snapshot",

      automaticRefreshEnabled: true,

      previousSeasonGradeCarryover: false,

      officialRulingsEnabled: false,
    };

  } catch (error) {
    console.error(
      "[BLTI Snapshot Reader]",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return unavailable(
      "Unable to read stored BLTI valuations."
    );
  }
}
