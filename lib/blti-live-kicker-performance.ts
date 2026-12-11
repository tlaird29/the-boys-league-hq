
import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

import {
  loadPlayerCrosswalk,
} from "./blti-nfl-player-crosswalk";

import {
  loadSecondaryPlayerCrosswalk,
} from "./blti-secondary-player-crosswalk";

import {
  resolveBltiKickerIdentities,
} from "./blti-kicker-identity";

import {
  loadExtendedSpecialStatistics,
} from "./blti-extended-special-statistics";

import {
  mapBltiNflverseKickerStats,
} from "./blti-nflverse-kicker-mapping";

import {
  getBoysSpecialScoringSettings,
} from "./blti-boys-special-teams-settings";

import {
  buildBltiSpecialTeamsPerformance,
  type BltiSpecialTeamsWeek,
} from "./blti-special-teams-performance";

export async function loadBltiLiveKickerPerformance(
  catalog: readonly StandalonePlayer[],
  season: number,
  throughWeek: number
) {
  const leagueKey =
    "boys-league-commissioner-settings";

  const settings =
    getBoysSpecialScoringSettings(
      season,
      leagueKey
    );

  const [
    source,
    crosswalk,
    secondary,
  ] = await Promise.all([
    loadExtendedSpecialStatistics(
      season,
      throughWeek,
      "K"
    ),

    loadPlayerCrosswalk(),

    loadSecondaryPlayerCrosswalk()
      .catch(error => {
        console.warn(
          "Secondary identity source:",
          error instanceof Error
            ? error.message
            : "Unavailable."
        );

        return null;
      }),
  ]);

  const identity =
    resolveBltiKickerIdentities(
      catalog,
      crosswalk.entries,
      secondary?.entries ?? []
    );

  const rows: BltiSpecialTeamsWeek[] = [];

  const rejected = new Set<string>();

  const unmatchedIds = new Set<string>();

  const matchedIds = new Set<string>();

  let unmatchedRows = 0;

  for (const row of source.records) {
    const player =
      identity.identities.get(
        row.sourceId
      );

    if (!player) {
      unmatchedRows++;

      unmatchedIds.add(
        row.sourceId
      );

      continue;
    }

    matchedIds.add(row.sourceId);

    try {
      rows.push({
        playerId: player.id,
        season,
        week: row.week,
        position: "K",
        identityVerified: true,
        statisticsComplete: true,

        statistics:
          mapBltiNflverseKickerStats(
            row.statistics
          ),
      });
    } catch {
      rejected.add(player.id);
    }
  }

  const performance =
    buildBltiSpecialTeamsPerformance(
      rows.filter(
        row => !rejected.has(row.playerId)
      ),
      settings,
      season,
      throughWeek,
      leagueKey
    );

  const eligiblePlayers =
    performance.players.filter(player =>
      player.position === "K" &&
      player.recordedGames >= 3 &&
      player.estimatedPointsPerGame !== null
    );

  const activeIds = new Set(
    catalog.filter(
      player =>
        player.position === "K" &&
        player.active &&
        player.team !== null
    ).map(player => player.id)
  );

  const activeEligiblePlayers =
    eligiblePlayers.filter(
      player =>
        activeIds.has(player.playerId)
    );

  const uniqueSourceIds = new Set(
    source.records.map(
      row => row.sourceId
    )
  );

  const identityCoveragePercent =
    Math.round(
      (
        source.records.length -
        unmatchedRows
      ) /
      source.records.length *
      1000
    ) / 10;

  const uniqueIdentityCoveragePercent =
    Math.round(
      matchedIds.size /
      uniqueSourceIds.size *
      1000
    ) / 10;

  const diagnostics = {
    crosswalkSource:
      crosswalk.source,

    crosswalkEntryCount:
      crosswalk.entryCount,

    secondarySource:
      secondary?.source ?? null,

    secondaryEntryCount:
      secondary?.entryCount ?? 0,

    combinedEntryCount:
      identity.combinedEntryCount,

    enrichedKickerCount:
      identity.enrichedKickerCount,

    ambiguousKickerCount:
      identity.ambiguousKickerCount,

    crosswalkConflictCount:
      identity.crosswalkConflictCount,

    sourceRows:
      source.records.length,

    unmatchedRows,

    unmatchedSourceIds:
      [...unmatchedIds],

    matchedSourcePlayers:
      matchedIds.size,

    uniqueSourcePlayers:
      uniqueSourceIds.size,

    identityCoveragePercent,

    uniqueIdentityCoveragePercent,

    eligiblePlayers:
      eligiblePlayers.length,

    activeEligiblePlayers:
      activeEligiblePlayers.length,

    rejectedMappingPlayers:
      rejected.size,
  };

  console.info(
    "BLTI kicker identity diagnostics:",
    JSON.stringify(diagnostics)
  );

  return {
    ...performance,

    eligiblePlayers,

    activeEligiblePlayers,

    retrievedAt:
      source.retrievedAt,

    sourceRows:
      source.records.length,

    unmatchedRows,

    rejectedMappingPlayers:
      rejected.size,

    identityCoveragePercent,

    uniqueIdentityCoveragePercent,

    diagnostics,

    minimumCoverageMet:
      activeEligiblePlayers.length >= 24,

    sourceCoverageVerified: false,

    projectionsVerified: false,

    officialRulingsEnabled: false,
  };
}
