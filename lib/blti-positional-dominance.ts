export type BltiPosition =
  | "RB"
  | "WR"
  | "TE"
  | "QB"
  | "DEF"
  | "K";

export type PositionalPerformance = {
  id: string;
  position: BltiPosition;
  actualPointsPerGame: number;
  projectedPointsPerGame: number;
  gamesPlayed: number;
};

export type PositionalDominanceSettings = {
  leagueSize: number;
  starters: Record<BltiPosition, number>;
};

export const DEFAULT_POSITIONAL_SETTINGS:
  PositionalDominanceSettings = {
    leagueSize: 10,
    starters: {
      RB: 2,
      WR: 2,
      TE: 1,
      QB: 1,
      DEF: 1,
      K: 1,
    },
  };

export const BLTI_POSITIONAL_BASE_WEIGHTS:
  Record<BltiPosition, number> = {
    RB: 1.15,
    WR: 1.05,
    TE: 0.90,
    QB: 0.75,
    DEF: 0.35,
    K: 0.25,
  };

export const BLTI_POSITIONAL_GRADE_CAPS:
  Record<BltiPosition, number> = {
    RB: 99.9,
    WR: 97,
    TE: 95,
    QB: 80,
    DEF: 20,
    K: 15,
  };

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function clamp(
  value: number,
  min: number,
  max: number
) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Experimental replacement-level scarcity adjustment.
 *
 * Applies only to QB and TE rank-based premiums.
 * Elite production premiums remain unchanged.
 * League lineup settings are not verified.
 */
export function getReplacementScarcityMultiplier(
  position: BltiPosition,
  pointsAboveReplacement: number,
  elitePointsAboveReplacement: number
): number {
  if (
    !Number.isFinite(pointsAboveReplacement) ||
    !Number.isFinite(elitePointsAboveReplacement)
  ) {
    throw new Error(
      "Invalid replacement scarcity evidence."
    );
  }

  if (position !== "QB" && position !== "TE") {
    return 1;
  }

  if (
    pointsAboveReplacement <= 0 ||
    elitePointsAboveReplacement <= 0
  ) {
    return 0;
  }

  const ratio = clamp(
    pointsAboveReplacement /
      elitePointsAboveReplacement,
    0,
    1
  );

  // Smoothstep: continuous transition from 0 to 1.
  return ratio * ratio * (3 - 2 * ratio);
}

function blendedProduction(
  player: PositionalPerformance
) {
  const actualWeight = Math.min(
    0.75,
    player.gamesPlayed / 12
  );

  return (
    player.actualPointsPerGame * actualWeight +
    player.projectedPointsPerGame *
      (1 - actualWeight)
  );
}

export function calculatePositionalDominance(
  players: readonly PositionalPerformance[],
  settings = DEFAULT_POSITIONAL_SETTINGS
) {
  const positions: BltiPosition[] = [
    "RB", "WR", "TE", "QB", "DEF", "K",
  ];

  const ids = new Set<string>();

  for (const player of players) {
    if (
      !player.id.trim() ||
      ids.has(player.id) ||
      !positions.includes(player.position) ||
      !Number.isFinite(player.actualPointsPerGame) ||
      !Number.isFinite(player.projectedPointsPerGame) ||
      !Number.isInteger(player.gamesPlayed) ||
      player.gamesPlayed < 0
    ) {
      throw new Error(
        "Invalid positional player input."
      );
    }

    ids.add(player.id);
  }

  if (
    !Number.isInteger(settings.leagueSize) ||
    settings.leagueSize < 2
  ) {
    throw new Error("Invalid league size.");
  }

  return positions.flatMap(position => {
    const starters = settings.starters[position];

    if (
      !Number.isInteger(starters) ||
      starters < 1
    ) {
      throw new Error(
        "Invalid positional starter count."
      );
    }

    const pool = players
      .filter(player =>
        player.position === position
      )
      .map(player => ({
        ...player,
        production: blendedProduction(player),
      }))
      .sort((a, b) =>
        b.production - a.production ||
        a.id.localeCompare(b.id)
      );

    const starterCount =
      settings.leagueSize * starters;

    const replacement = pool[starterCount];
    const fifth = pool[4];

    return pool.map((player, index) => {
      const positionalRank =
        pool.findIndex(
          row =>
            row.production === player.production
        ) + 1;

      const baseline =
        replacement?.production ?? null;

      const aboveReplacement =
        baseline === null
          ? null
          : Math.max(
              0,
              player.production - baseline
            );

      const eliteAdvantage =
        fifth
          ? Math.max(
              0,
              player.production - fifth.production
            )
          : null;

      const rankComponent =
        Math.exp(
          -(positionalRank - 1) /
          Math.max(1, starterCount)
        ) * 100;

      const baseWeight =
        BLTI_POSITIONAL_BASE_WEIGHTS[position];

      // Use the fifth-ranked player's production as
      // the full-premium reference. This is an
      // experimental production anchor, not a
      // verified waiver-wire availability measure.
      const elitePointsAboveReplacement =
        baseline === null || !fifth
          ? null
          : Math.max(
              0,
              fifth.production - baseline
            );

      const replacementScarcityMultiplier =
        aboveReplacement === null ||
        elitePointsAboveReplacement === null
          ? null
          : getReplacementScarcityMultiplier(
              position,
              aboveReplacement,
              elitePointsAboveReplacement
            );

      const eliteMultiplier =
        position === "TE" &&
        positionalRank <= 3
          ? 2.5
          : position === "RB"
            ? 2
            : 1.5;

      const dominancePremium =
        aboveReplacement === null ||
        eliteAdvantage === null
          ? null
          : clamp(
              aboveReplacement * 2 +
              eliteAdvantage * eliteMultiplier,
              0,
              40
            );

      let positionalScore =
        dominancePremium === null ||
        replacementScarcityMultiplier === null
          ? null
          : round(
              clamp(
                rankComponent *
                  baseWeight *
                  0.60 *
                  replacementScarcityMultiplier +
                dominancePremium,
                0,
                BLTI_POSITIONAL_GRADE_CAPS[position]
              )
            );

      if (positionalScore !== null) {
        if (position === "K") {
          positionalScore = Math.min(
            positionalScore,
            positionalRank <= 3 ? 15 : 3
          );
        }

        if (position === "DEF") {
          positionalScore = Math.min(
            positionalScore,
            positionalRank <= 3 ? 20 : 8
          );
        }

        if (
          positionalScore > 95 &&
          (
            player.gamesPlayed < 8 ||
            (eliteAdvantage ?? 0) < 8 ||
            (aboveReplacement ?? 0) < 15
          )
        ) {
          positionalScore = 95;
        }
      }

      return {
        id: player.id,
        position,
        positionalRank,
        rankOrder: index + 1,
        playerPoolSize: pool.length,

        blendedPointsPerGame:
          round(player.production),

        replacementPointsPerGame:
          baseline === null
            ? null
            : round(baseline),

        pointsAboveReplacement:
          aboveReplacement === null
            ? null
            : round(aboveReplacement),

        eliteProductionAdvantage:
          eliteAdvantage === null
            ? null
            : round(eliteAdvantage),

        dominancePremium:
          dominancePremium === null
            ? null
            : round(dominancePremium),

        positionalScore,

        coverageComplete:
          Boolean(replacement && fifth),
      };
    });
  });
}
