import type {
  StoredPerformancePlayer,
} from "./blti-nfl-performance-validation";

export type BltiPerformanceEvidence = {
  id: string;
  name: string;
  position: "QB" | "RB" | "WR" | "TE";
  team: string | null;
  gsisId: string;
  season: number;
  throughWeek: number;
  actualPointsPerGame: number;
  identityVerified: true;
  catalogActive: boolean;
  projectedPointsPerGame: null;
  projectionsVerified: false;
  currentSeasonEligibilityVerified: false;
  participationVerified: false;
  officialRulingsEnabled: false;
};

export function buildBltiPerformanceEvidence(
  players: readonly StoredPerformancePlayer[],
  season: number,
  throughWeek: number
) {
  if (
    !Number.isInteger(season) ||
    season < 2020 ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 1 ||
    throughWeek >
      (season === 2020 ? 17 : 18)
  ) {
    throw new Error(
      "Invalid performance evidence period."
    );
  }

  const ids = new Set<string>();
  const gsisIds = new Set<string>();

  const evidence: BltiPerformanceEvidence[] =
    players.map(player => {
      if (
        !player.id ||
        !player.gsisId ||
        player.identityVerified !== true ||
        ids.has(player.id) ||
        gsisIds.has(player.gsisId) ||
        !Number.isFinite(
          player.actualPointsPerGame
        )
      ) {
        throw new Error(
          "Invalid performance evidence."
        );
      }

      ids.add(player.id);
      gsisIds.add(player.gsisId);

      return {
        id: player.id,
        name: player.name,
        position: player.position,
        team: player.team,
        gsisId: player.gsisId,
        season,
        throughWeek,
        actualPointsPerGame:
          player.actualPointsPerGame,
        identityVerified: true,
        catalogActive: player.active,
        projectedPointsPerGame: null,
        projectionsVerified: false,
        currentSeasonEligibilityVerified: false,
        participationVerified: false,
        officialRulingsEnabled: false,
      };
    });

  return {
    season,
    throughWeek,
    players: evidence,
    playerCount: evidence.length,
    source: "nflverse" as const,
    yahooConnectionRequired: false,
    projectionsVerified: false,
    officialRulingsEnabled: false,
  };
}