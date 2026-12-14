
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import type {
  VerifiedBltiIdentity,
} from "./blti-hub-valuation-integration";

export async function readBltiHubIdentities(
  client: SupabaseClient,
  input: {
    season: number;
    leagueKey: string;
    authorizationReference: string;
    authorized: boolean;
  }
): Promise<VerifiedBltiIdentity[] | null> {
  if (
    input.authorized !== true ||
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100 ||
    !input.leagueKey.trim() ||
    !input.authorizationReference.trim()
  ) {
    return null;
  }

  try {
    const { data, error } = await client
      .from("blti_verified_hub_identities")
      .select(
        "league_player_id,valuation_player_id,verified"
      )
      .eq("season", input.season)
      .eq("league_key", input.leagueKey)
      .eq(
        "authorization_reference",
        input.authorizationReference
      )
      .eq("verified", true)
      .limit(5000);

    if (
      error ||
      !data ||
      data.length === 0 ||
      data.length >= 5000
    ) {
      return null;
    }

    const leagueIds = new Set<string>();
    const valuationIds = new Set<string>();

    const identities: VerifiedBltiIdentity[] = [];

    for (const row of data) {
      if (
        typeof row.league_player_id !== "string" ||
        typeof row.valuation_player_id !== "string" ||
        !row.league_player_id.trim() ||
        !row.valuation_player_id.trim() ||
        row.verified !== true ||
        leagueIds.has(row.league_player_id) ||
        valuationIds.has(row.valuation_player_id)
      ) {
        return null;
      }

      leagueIds.add(row.league_player_id);
      valuationIds.add(row.valuation_player_id);

      identities.push({
        leaguePlayerId: row.league_player_id,
        valuationPlayerId:
          row.valuation_player_id,
        verified: true,
      });
    }

    return identities;
  } catch {
    return null;
  }
}
