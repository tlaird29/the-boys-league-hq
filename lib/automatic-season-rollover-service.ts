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

  persistedFinalizationEvidenceImplemented: true,

  atomicRegistryTransitionImplemented: true,

  automaticExecutionEnabled: false,

  commissionerApprovalRequired: false,

  historicalNewsletterBackfillEnabled: false,

  previousSeasonGradeCarryover: false,
} as const;

function authorizationReferences() {
  return {
    historical:
      process.env.HISTORICAL_AUTHORIZATION_REFERENCE
        ?.trim() ?? "",

    archive:
      process.env.SEASON_ARCHIVE_AUTHORIZATION_REFERENCE
        ?.trim() ?? "",

    awards:
      process.env.ANNUAL_AWARD_AUTHORIZATION_REFERENCE
        ?.trim() ?? "",
  };
}

function validReference(
  reference: string
): boolean {
  return (
    reference.length > 0 &&
    reference.length <= 500
  );
}

export function getSeasonRolloverReadiness() {
  const policy =
    getHistoricalAccessPolicy();

  const references =
    authorizationReferences();

  const blockers: string[] = [];

  if (
    !policy.automaticHistoricalImportAllowed ||
    !policy.historicalRecordStorageAllowed ||
    !policy.historicalRecordPublicationAllowed
  ) {
    blockers.push(
      "Historical import, retention and publication authorization required."
    );
  }

  if (
    !Object.values(references).every(
      validReference
    )
  ) {
    blockers.push(
      "Verified historical, archive and annual award authorization references required."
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
    ready:
      blockers.length === 0,

    blockers,

    commissionerApprovalRequired: false,

    persistedFinalizationEvidenceImplemented:
      SEASON_ROLLOVER_READINESS
        .persistedFinalizationEvidenceImplemented,

    atomicRegistryTransitionImplemented:
      SEASON_ROLLOVER_READINESS
        .atomicRegistryTransitionImplemented,

    preserveHistoricalRecords: true,

    previousSeasonGradeCarryover: false,

    historicalNewsletterBackfillEnabled: false,
  };
}

export async function runAutomaticSeasonRollover(
  client: SupabaseClient,
  discover: () =>
    Promise<DiscoveredFantasySeason[]>
) {
  const readiness =
    getSeasonRolloverReadiness();

  let discoveryAttempts = 0;

  let registrationAttempts = 0;

  const result = (
    status: string,
    reason: string,
    season: number | null = null
  ) => ({
    status,

    reason,

    season,

    discoveryAttempts,

    registrationAttempts,

    preserveHistoricalRecords: true,

    commissionerApprovalRequired: false,

    previousPlayerGradesCopied: 0,

    historicalNewsletterJobs: 0,

    emailsSent: 0,

    amountSpentCents: 0,
  });

  // No database or Yahoo request is permitted
  // until every authorization gate passes.

  if (!readiness.ready) {
    return result(
      "blocked",
      readiness.blockers.join(" ")
    );
  }

  const references =
    authorizationReferences();

  if (
    !Object.values(references).every(
      validReference
    )
  ) {
    return result(
      "blocked",
      "Authorization references unavailable."
    );
  }

  if (
    typeof discover !== "function"
  ) {
    return result(
      "blocked",
      "Trusted Yahoo season discovery unavailable."
    );
  }

  try {
    const { data, error } =
      await client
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

    if (
      error ||
      !Array.isArray(data) ||
      data.length === 0
    ) {
      return result(
        "failed",
        "Season registry unavailable."
      );
    }

    const registeredSeasons:
      RegisteredFantasySeason[] =
      data.map(row => ({
        season:
          row.season,

        leagueKey:
          row.league_key,

        status:
          row.status,

        archiveVerified:
          row.archive_verified,
      }));

    const activeSeasons =
      registeredSeasons.filter(
        season =>
          season.status === "active"
      );

    if (activeSeasons.length !== 1) {
      return result(
        "conflict",
        "Current season identity is ambiguous."
      );
    }

    const active =
      activeSeasons[0];

    const finalization =
      await client.rpc(
        "get_rollover_finalization_evidence",
        {
          p_season:
            active.season,

          p_historical_reference:
            references.historical,

          p_archive_reference:
            references.archive,

          p_award_reference:
            references.awards,
        }
      );

    if (finalization.error) {
      return result(
        "failed",
        "Season finalization evidence unavailable."
      );
    }

    if (finalization.data !== true) {
      return result(
        "waiting",
        "Published annual awards, season archive and career records are required."
      );
    }

    // The actual persisted evidence is now verified.
    // Do not write registry changes until registration
    // succeeds in the atomic database transaction.

    const planningRegistry =
      registeredSeasons.map(
        season =>
          season.season === active.season
            ? {
                ...season,
                archiveVerified: true,
              }
            : season
      );

    discoveryAttempts++;

    const discoveredSeasons =
      await discover();

    if (!Array.isArray(discoveredSeasons)) {
      return result(
        "failed",
        "Invalid trusted season discovery response."
      );
    }

    const decision =
      evaluateSeasonRollover({
        registeredSeasons:
          planningRegistry,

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

    const next =
      decision.candidate;

    const previous =
      decision.previousSeason;

    if (
      next.finished !== false ||
      next.commissionerVerified !== true ||
      next.continuityVerified !== true ||
      next.sourceAuthorized !== true ||
      next.teamCount !== 10 ||
      next.gameCode !== "nfl"
    ) {
      return result(
        "blocked",
        "Discovered season failed continuity verification."
      );
    }

    // Recheck the authorization policy immediately
    // before attempting the database transition.

    if (
      !getSeasonRolloverReadiness().ready
    ) {
      return result(
        "blocked",
        "Rollover authorization changed."
      );
    }

    registrationAttempts++;

    const registration =
      await client.rpc(
        "register_verified_next_fantasy_season",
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

          p_historical_reference:
            references.historical,

          p_archive_reference:
            references.archive,

          p_award_reference:
            references.awards,

          p_discovered_at:
            next.retrievedAt,

          p_commissioner_verified:
            next.commissionerVerified,

          p_continuity_verified:
            next.continuityVerified,

          p_next_season_finished:
            next.finished,
        }
      );

    if (registration.error) {
      return result(
        "uncertain",
        "Registration acknowledgement unavailable. Verify the existing season transition before retrying."
      );
    }

    if (
      registration.data === "registered" ||
      registration.data === "already-registered"
    ) {
      return result(
        registration.data,
        "Verified next fantasy season registered.",
        next.season
      );
    }

    if (
      registration.data ===
        "awaiting-finalization"
    ) {
      return result(
        "waiting",
        "Season finalization evidence changed before registration."
      );
    }

    if (
      registration.data === "invalid" ||
      registration.data === "conflict"
    ) {
      return result(
        registration.data,
        "Season transition did not pass verification."
      );
    }

    return result(
      "uncertain",
      "Unexpected registration response. Reconciliation required."
    );

  } catch {

    if (registrationAttempts > 0) {
      return result(
        "uncertain",
        "Registration may have completed. Verify the existing season transition before retrying."
      );
    }

    return result(
      "failed",
      "Automatic season rollover failed."
    );
  }
}