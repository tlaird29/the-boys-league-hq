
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
    const pageSize = 500;
    const maximumRows = 5000;

    const leagueIds = new Set<string>();
    const valuationIds = new Set<string>();

    const identities: VerifiedBltiIdentity[] = [];

    for (
      let offset = 0;
      offset <= maximumRows;
      offset += pageSize
    ) {
      const { data, error, count } = await client
        .from("blti_verified_hub_identities")
        .select(
          "league_player_id,valuation_player_id,verified,verified_at,evidence_reference",
          { count: "exact" }
        )
        .eq("season", input.season)
        .eq("league_key", input.leagueKey)
        .eq(
          "authorization_reference",
          input.authorizationReference
        )
        .eq("verified", true)
        .order("league_player_id", {
          ascending: true,
        })
        .range(
          offset,
          offset + pageSize - 1
        );

      if (
        error ||
        !data ||
        count === null ||
        count > maximumRows
      ) {
        return null;
      }

      for (const row of data) {
        if (
          typeof row.league_player_id !== "string" ||
          typeof row.valuation_player_id !== "string" ||
          !row.league_player_id.trim() ||
          !row.valuation_player_id.trim() ||
          row.verified !== true ||
          typeof row.evidence_reference !== "string" ||
          !row.evidence_reference.trim() ||
          typeof row.verified_at !== "string" ||
          !Number.isFinite(Date.parse(row.verified_at)) ||
          Date.parse(row.verified_at) > Date.now() ||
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

      if (identities.length === count) {
        return identities.length > 0
          ? identities
          : null;
      }

      if (
        data.length !== pageSize ||
        identities.length > count
      ) {
        return null;
      }
    }

    return null;

  } catch {
    return null;
  }
}
