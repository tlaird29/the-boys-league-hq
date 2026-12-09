
import {
  discoverNextFantasySeason,
  type DiscoveredFantasySeason,
} from "./automatic-season-discovery";

export type RegisteredFantasySeason = {
  season: number;
  leagueKey: string;
  status: "active" | "archived";
  archiveVerified: boolean;
};

export type SeasonRolloverInput = {
  registeredSeasons:
    readonly RegisteredFantasySeason[];

  discoveredSeasons:
    readonly DiscoveredFantasySeason[];

  sourceAuthorized: boolean;

  retentionAuthorized: boolean;

  executionEnabled: boolean;

  now?: number;
};

export function evaluateSeasonRollover(
  input: SeasonRolloverInput
) {
  const stop = (
    status: string,
    reason: string
  ) => ({
    status,
    reason,
    candidate: null,
    previousSeason: null,
    preserveHistoricalRecords: true,
    resetLifetimeStatistics: false,
    commissionerApprovalRequired: false,
  });

  if (
    !input.sourceAuthorized ||
    !input.retentionAuthorized ||
    !input.executionEnabled
  ) {
    return stop(
      "blocked",
      "Authorized rollover execution unavailable."
    );
  }

  const seasons = [
    ...input.registeredSeasons,
  ].sort(
    (a, b) => a.season - b.season
  );

  if (seasons.length === 0) {
    return stop(
      "invalid",
      "No registered league history."
    );
  }

  const keys = new Set<string>();

  for (let i = 0; i < seasons.length; i++) {
    const season = seasons[i];

    if (
      !Number.isInteger(season.season) ||
      season.season !== 2020 + i ||
      !/^\d+\.l\.\d+$/.test(
        season.leagueKey
      ) ||
      keys.has(season.leagueKey) ||
      !["active", "archived"].includes(
        season.status
      )
    ) {
      return stop(
        "invalid",
        "Historical season registry is inconsistent."
      );
    }

    keys.add(season.leagueKey);
  }

  const active = seasons.filter(
    season => season.status === "active"
  );

  const latest = seasons[seasons.length - 1];

  if (
    active.length !== 1 ||
    active[0].season !== latest.season
  ) {
    return stop(
      "invalid",
      "Current season identity is ambiguous."
    );
  }

  if (
    seasons.slice(0, -1).some(
      season =>
        season.status !== "archived" ||
        !season.archiveVerified
    )
  ) {
    return stop(
      "invalid",
      "Previous historical archives are incomplete."
    );
  }

  if (!latest.archiveVerified) {
    return stop(
      "waiting",
      "Current season archive is not finalized."
    );
  }

  const discovery =
    discoverNextFantasySeason({
      currentSeason: latest.season,
      currentLeagueKey: latest.leagueKey,
      candidates: input.discoveredSeasons,
      now: input.now,
    });

  if (
    discovery.status !== "discovered" ||
    !discovery.candidate
  ) {
    return stop(
      discovery.status,
      "Next league season requires verified discovery."
    );
  }

  if (
    keys.has(
      discovery.candidate.leagueKey
    )
  ) {
    return stop(
      "invalid",
      "Discovered league key already belongs to historical season."
    );
  }

  return {
    status: "ready",
    reason: "Verified annual rollover available.",
    candidate: discovery.candidate,
    previousSeason: latest,
    preserveHistoricalRecords: true,
    resetLifetimeStatistics: false,
    commissionerApprovalRequired: false,
  };
}
