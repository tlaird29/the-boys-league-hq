import "server-only";

import { createClient } from "@supabase/supabase-js";

import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

import {
  validateBltiPlayerCatalog,
  isBltiCatalogFresh,
} from "./blti-player-catalog-validation";

export async function readBltiPlayerCatalog() {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    players: [] as StandalonePlayer[],
    retrievedAt: null,
    playerCount: 0,
    officialRulingsEnabled: false,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return unavailable("Catalog storage not configured.");
  }

  try {
    const client = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await client
      .from("blti_player_catalog")
      .select("retrieved_at, player_count, players")
      .eq("source", "sleeper")
      .maybeSingle();

    if (error || !data || !Array.isArray(data.players)) {
      return unavailable("Player catalog unavailable.");
    }

    const players = data.players as StandalonePlayer[];
    const validation = validateBltiPlayerCatalog(players);

    if (
      !validation.valid ||
      data.player_count !== players.length
    ) {
      return unavailable("Stored catalog failed validation.");
    }

    const fresh = isBltiCatalogFresh(data.retrieved_at);

    return {
      status: fresh ? "ready" as const : "stale" as const,
      reason: fresh ? null : "Player catalog requires refresh.",
      players,
      retrievedAt: data.retrieved_at as string,
      playerCount: players.length,
      positionCounts: validation.positionCounts,
      yahooConnectionRequired: false,
      valuationsVerified: false,
      officialRulingsEnabled: false,
    };
  } catch {
    return unavailable("Player catalog read failed.");
  }
}