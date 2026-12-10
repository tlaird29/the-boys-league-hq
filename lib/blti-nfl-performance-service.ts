import "server-only";

import {
  readBltiPlayerCatalog,
} from "./blti-player-catalog-reader";

import {
  fetchNflversePlayerWeeks,
} from "./nflverse-player-source";

import {
  buildNflPerformanceProfiles,
} from "./nflverse-performance";

import {
  matchNflPerformanceIdentities,
} from "./blti-nfl-identity-matching";

import {
  loadPlayerCrosswalk,
  enrichPlayerCatalog,
} from "./blti-nfl-player-crosswalk";

export async function loadBltiNflPerformance(
  season: number,
  throughWeek: number
) {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    players: [],
    officialRulingsEnabled: false,
    yahooConnectionRequired: false,
  });

  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek >
      (season === 2020 ? 17 : 18)
  ) {
    return unavailable(
      "Invalid NFL performance period."
    );
  }

  try {
    const catalog =
      await readBltiPlayerCatalog();

    if (catalog.status !== "ready") {
      return unavailable(
        "Fresh player catalog required."
      );
    }

    const [
      source,
      crosswalk,
    ] = await Promise.all([
      fetchNflversePlayerWeeks(season),
      loadPlayerCrosswalk(),
    ]);

    const enriched =
      enrichPlayerCatalog(
        catalog.players,
        crosswalk.entries
      );

    const regularSeason =
      source.players.filter(
        record =>
          record.season === season &&
          record.seasonType === "REG" &&
          record.week <= throughWeek
      );

    if (!regularSeason.length) {
      return unavailable(
        "No statistics for requested period."
      );
    }

    const latestSourceWeek =
      Math.max(
        ...regularSeason.map(
          record => record.week
        )
      );

    if (
      latestSourceWeek !== throughWeek
    ) {
      return unavailable(
        "NFL statistics have not reached the requested week."
      );
    }

    for (
      let week = 1;
      week <= throughWeek;
      week++
    ) {
      if (
        !regularSeason.some(
          record => record.week === week
        )
      ) {
        return unavailable(
          `Missing NFL statistical week ${week}.`
        );
      }
    }

    const identity =
      matchNflPerformanceIdentities(
        enriched.players,
        regularSeason
      );

    if (
      identity.matchedPlayerCount === 0 ||
      identity.identityCoveragePercent < 90
    ) {
      return unavailable(
        `Insufficient identity coverage: ${
          identity.identityCoveragePercent
        }%.`
      );
    }

    const profiles =
      buildNflPerformanceProfiles(
        identity.matched.map(item => ({
          ...item.record,
          playerId:
            item.catalogPlayerId,
        })),
        season,
        throughWeek
      );

    const playerIndex =
      new Map(
        enriched.players.map(
          player => [
            player.id,
            player,
          ]
        )
      );

    const players =
      profiles.players.map(profile => {
        const player =
          playerIndex.get(
            profile.playerId
          )!;

        return {
          ...profile,
          id: player.id,
          name: player.name,
          team: player.team,
          gsisId: player.gsisId,
          active: player.active,
          injuryStatus:
            player.injuryStatus,
          identityVerified: true,
          actualPointsPerGame:
            profile.seasonAverage,
          projectedPointsPerGame: null,
          projectionsVerified: false,
          currentSeasonEligibilityVerified:
            false,
          grade: null,
        };
      });

    return {
      status: "experimental" as const,
      source: source.source,
      attribution:
        source.attribution,
      sourceUrl:
        source.sourceUrl,
      retrievedAt:
        source.retrievedAt,
      sourceLastModified:
        source.sourceLastModified,
      season,
      throughWeek,
      latestSourceWeek,
      playerCount:
        players.length,
      identityCoveragePercent:
        identity.identityCoveragePercent,
      unmatchedPlayerCount:
        identity.unmatchedPlayerIds.length,
      ambiguousPlayerCount:
        identity.ambiguousPlayerIds.length,
      positionConflictCount:
        identity.positionConflictIds.length,
      crosswalkSource:
        crosswalk.source,
      crosswalkEntryCount:
        crosswalk.entryCount,
      crosswalkEnrichedCount:
        enriched.enrichedCount,
      crosswalkConflictCount:
        enriched.conflictCount,
      crosswalkAmbiguousCount:
        enriched.ambiguousCount,
      players,
      yahooConnectionRequired: false,
      projectionsVerified: false,
      valuationsVerified: false,
      officialRulingsEnabled: false,
    };
  } catch (error) {
    console.error(
      "BLTI NFL performance retrieval failed:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return unavailable(
      "External NFL performance retrieval failed."
    );
  }
}