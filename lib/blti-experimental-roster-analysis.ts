import type {
  WebsiteTradePlayer,
} from "./blti-website-trade";

const POSITIONS = [
  "QB", "RB", "WR", "TE", "DEF", "K",
] as const;

export function analyzeExperimentalRoster(
  players: readonly WebsiteTradePlayer[]
) {
  const positions = POSITIONS.map(position => {
    const roster = players
      .filter(player =>
        player.position === position
      );

    const valued = roster
      .filter(player =>
        typeof player.grade === "number" &&
        Number.isFinite(player.grade)
      )
      .sort((a, b) =>
        (b.grade ?? 0) - (a.grade ?? 0)
      );

    const starterCount =
      position === "RB" ||
      position === "WR"
        ? 2
        : 1;

    const starters =
      valued.slice(0, starterCount);

    const starterGrade =
      starters.length === starterCount
        ? starters.reduce(
            (sum, player) =>
              sum + player.grade!,
            0
          ) / starterCount
        : null;

    return {
      position,

      rosterCount: roster.length,

      valuedCount: valued.length,

      unvaluedCount:
        roster.length - valued.length,

      starterCount,

      starterGrade,

      depthCount: Math.max(
        0,
        roster.length - starterCount
      ),

      strongestPlayer:
        valued[0]?.name ?? null,

      strength:
        starterGrade === null
          ? "unknown"
          : starterGrade >= 75
            ? "strong"
            : starterGrade >= 50
              ? "adequate"
              : "weak",
    };
  });

  return {
    positions,

    playerCount: players.length,

    valuedPlayerCount:
      players.filter(player =>
        typeof player.grade === "number" &&
        Number.isFinite(player.grade)
      ).length,

    strengths: positions
      .filter(position =>
        position.strength === "strong"
      )
      .map(position => position.position),

    needs: positions
      .filter(position =>
        position.strength === "weak"
      )
      .map(position => position.position),

    unknownPositions: positions
      .filter(position =>
        position.strength === "unknown"
      )
      .map(position => position.position),

    lineupSettingsVerified: false,

    officialRulingsEnabled: false,
  };
}