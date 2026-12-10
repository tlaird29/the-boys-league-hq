import "server-only";

import { createClient } from "@supabase/supabase-js";

import {
  loadSleeperPlayerCatalog,
} from "./blti-sleeper-player-source";

import {
  validateBltiPlayerCatalog,
  BLTI_CATALOG_POLICY,
} from "./blti-player-catalog-validation";

export async function refreshBltiPlayerCatalog() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return {
      status: "blocked",
      reason: "Database configuration unavailable.",
      databaseWrites: 0,
    };
  }

  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  try {
    const { data: previous, error: readError } = await client
      .from("blti_player_catalog")
      .select("retrieved_at, player_count")
      .eq("source", "sleeper")
      .maybeSingle();

    if (readError) {
      throw new Error("Catalog storage unavailable.");
    }

    if (previous) {
      const age =
        Date.now() - Date.parse(previous.retrieved_at);

      if (
        age >= 0 &&
        age < BLTI_CATALOG_POLICY.refreshHours * 3600000
      ) {
        return {
          status: "not-due",
          playerCount: previous.player_count,
          databaseWrites: 0,
        };
      }
    }

    const catalog = await loadSleeperPlayerCatalog();

    const validation = validateBltiPlayerCatalog(
      catalog.players,
      previous?.player_count ?? 0
    );

    if (!validation.valid) {
      return {
        status: "rejected",
        issues: validation.issues,
        databaseWrites: 0,
        previousCatalogPreserved: true,
      };
    }

    const { data: saved, error: writeError } =
      await client.rpc("blti_save_player_catalog", {
        p_retrieved_at: catalog.retrievedAt,
        p_players: catalog.players,
      });

    if (writeError) {
      throw new Error("Catalog storage failed.");
    }

    return {
      status: saved === true ? "completed" : "superseded",
      playerCount: catalog.playerCount,
      positionCounts: validation.positionCounts,
      retrievedAt: catalog.retrievedAt,
      databaseWrites: saved === true ? 1 : 0,
      yahooConnectionRequired: false,
      valuationsUpdated: false,
      officialRulingsEnabled: false,
    };
  } catch {
    return {
      status: "failed",
      reason: "Player catalog refresh failed.",
      databaseWrites: 0,
      officialRulingsEnabled: false,
    };
  }
}