
import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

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

  const source =
    await loadExtendedSpecialStatistics(
      season,
      throughWeek,
      "K"
    );

  const rows: BltiSpecialTeamsWeek[] = [];

  const rejected = new Set<string>();

  let unmatchedRows = 0;

  for (const row of source.records) {
    const matches = catalog.filter(
      player =>
        player.position === "K" &&
        player.gsisId === row.sourceId
    );

    if (matches.length !== 1) {
      unmatchedRows++;
      continue;
    }

    const player = matches[0];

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

  return {
    ...performance,

    eligiblePlayers,

    retrievedAt: source.retrievedAt,

    sourceRows: source.records.length,

    unmatchedRows,

    rejectedMappingPlayers:
      rejected.size,

    identityCoveragePercent:
      Math.round(
        (
          source.records.length -
          unmatchedRows
        ) /
        source.records.length *
        1000
      ) / 10,

    minimumCoverageMet:
      eligiblePlayers.length >= 24,

    sourceCoverageVerified: false,

    projectionsVerified: false,

    officialRulingsEnabled: false,
  };
}
