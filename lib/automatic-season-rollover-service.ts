
import "server-only";

import type {
  SupabaseClient,
} from "@supabase/supabase-js";

import {
  getHistoricalAccessPolicy,
} from "./historical-access-policy";

import {
  evaluateSeasonRollover,
  type RegisteredFantasySeason,
} from "./automatic-season-rollover";

import type {
  DiscoveredFantasySeason,
} from "./automatic-season-discovery";

export const SEASON_ROLLOVER_READINESS = {
  verifiedYahooDiscovery: false,
  verifiedRegistryInitialization: false,
  verifiedArchiveFinalization: false,
  automaticExecutionEnabled: false,
  commissionerApprovalRequired: false,
} as const;

export function getSeasonRolloverReadiness() {
  const policy =
    getHistoricalAccessPolicy();

  const blockers: string[] = [];

  if (
    !policy.automaticHistoricalImportAllowed ||
    !policy.historicalRecordStorageAllowed
  ) {
    blockers.push(
      "Historical import and retention authorization required."
    );
  }

  if (
    !SEASON_ROLLOVER_READINESS
      .verifiedYahooDiscovery
  ) {
    blockers.push(
      "Yahoo season discovery requires verification."
    );
  }

  if (
    !SEASON_ROLLOVER_READINESS
      .verifiedRegistryInitialization
  ) {
    blockers.push(
      "Historical season registry requires initialization."
    );
  }

  if (
    !SEASON_ROLLOVER_READINESS
      .verifiedArchiveFinalization
  ) {
    blockers.push(
      "Archive finalization integration requires verification."
    );
  }

  if (
    !SEASON_ROLLOVER_READINESS
      .automaticExecutionEnabled ||
    process.env.AUTOMATIC_SEASON_ROLLOVER !==
      "enabled"
  ) {
    blockers.push(
      "Automatic rollover is disabled."
    );
  }

  return {
    ready: blockers.length === 0,
    blockers,
    commissionerApprovalRequired: false,
  };
}

export async function runAutomaticSeasonRollover(
  client: SupabaseClient,
  discover: () =>
    Promise<DiscoveredFantasySeason[]>
) {
  const readiness =
    getSeasonRolloverReadiness();

  const result = (
    status: string,
    reason: string,
    season: number | null = null
  ) => ({
    status,
    reason,
    season,
    preserveHistoricalRecords: true,
    commissionerApprovalRequired: false,
  });

  if (!readiness.ready) {
    return result(
      "blocked",
      readiness.blockers.join(" ")
    );
  }

  const reference =
    process.env.HISTORICAL_AUTHORIZATION_REFERENCE
      ?.trim();

  if (!reference) {
    return result(
      "blocked",
      "Authorization reference unavailable."
    );
  }

  try {
    const { data, error } = await client
      .from("fantasy_season_registry")
      .select(`
        season,
        league_key,
        status,
        archive_verified
      `)
      .order("season", {
        ascending: true,
      });

    if (error || !data?.length) {
      return result(
        "failed",
        "Season registry unavailable."
      );
    }

    const registeredSeasons:
      RegisteredFantasySeason[] =
      data.map(row => ({
        season: row.season,
        leagueKey: row.league_key,
        status: row.status,
        archiveVerified:
          row.archive_verified,
      }));

    const active =
      registeredSeasons.find(
        season =>
          season.status === "active"
      );

    if (!active?.archiveVerified) {
      return result(
        "waiting",
        "Current season archive is not finalized."
      );
    }

    const discoveredSeasons =
      await discover();

    const decision =
      evaluateSeasonRollover({
        registeredSeasons,
        discoveredSeasons,
        sourceAuthorized: true,
        retentionAuthorized: true,
        executionEnabled: true,
      });

    if (
      decision.status !== "ready" ||
      !decision.candidate ||
      !decision.previousSeason
    ) {
      return result(
        decision.status,
        decision.reason
      );
    }

    const next = decision.candidate;
    const previous = decision.previousSeason;

    const {
      data: registered,
      error: registrationError,
    } = await client.rpc(
      "register_next_fantasy_season",
      {
        p_previous_season:
          previous.season,

        p_previous_league_key:
          previous.leagueKey,

        p_next_season:
          next.season,

        p_next_league_key:
          next.leagueKey,

        p_next_league_name:
          next.leagueName,

        p_authorization_reference:
          reference,

        p_discovered_at:
          next.retrievedAt,
      }
    );

    if (registrationError) {
      return result(
        "failed",
        "Season registration failed."
      );
    }

    if (registered !== true) {
      return result(
        "conflict",
        "Season registry changed or verification failed."
      );
    }

    return result(
      "registered",
      "Next fantasy season registered.",
      next.season
    );

  } catch {
    return result(
      "failed",
      "Automatic season rollover failed."
    );
  }
}
