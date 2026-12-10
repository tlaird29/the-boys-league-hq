
import {
  calculatePositionalDominance,
  DEFAULT_POSITIONAL_SETTINGS,
  type PositionalDominanceSettings,
} from "./blti-positional-dominance";

import {
  calculateProprietaryValuation,
  type ProprietaryValuationInput,
} from "./blti-proprietary-valuation";

import {
  evaluateStandalonePackage,
} from "./blti-standalone-package";

export type ProprietaryCatalogPlayer = Omit<
  ProprietaryValuationInput,
  "positionalDominanceGrade" | "now"
>;

export type ProprietaryCatalogInput = {
  season: number;
  players: readonly ProprietaryCatalogPlayer[];
  settings?: PositionalDominanceSettings;
  now?: number;
};

export function buildProprietaryCatalog(
  input: ProprietaryCatalogInput
) {
  const now = input.now ?? Date.now();

  if (
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100 ||
    !input.players.length ||
    new Set(
      input.players.map(player => player.id)
    ).size !== input.players.length ||
    input.players.some(
      player => player.season !== input.season
    )
  ) {
    throw new Error("Invalid proprietary catalog.");
  }

  const settings =
    input.settings ??
    DEFAULT_POSITIONAL_SETTINGS;

  const eligible = input.players.filter(
    player =>
      player.identityVerified &&
      player.currentSeasonEligible
  );

  const positionalEvidence =
    eligible.filter(player =>
      Number.isFinite(
        player.production.projectedPointsPerGame
      ) &&
      (
        player.production.actualPointsPerGame === null ||
        Number.isFinite(
          player.production.actualPointsPerGame
        )
      ) &&
      Number.isInteger(
        player.production.gamesPlayed
      ) &&
      player.production.gamesPlayed >= 0
    );

  const positionalResults =
    calculatePositionalDominance(
      positionalEvidence.map(player => ({
        id: player.id,
        position: player.position,
        actualPointsPerGame:
          player.production.actualPointsPerGame ??
          player.production.projectedPointsPerGame,
        projectedPointsPerGame:
          player.production.projectedPointsPerGame,
        gamesPlayed:
          player.production.actualPointsPerGame === null
            ? 0
            : player.production.gamesPlayed,
      })),
      settings
    );

  const positionalIndex = new Map(
    positionalResults.map(row => [row.id, row])
  );

  const players = eligible.map(player => {
    const positional =
      positionalIndex.get(player.id);

    const valuation =
      calculateProprietaryValuation({
        ...player,
        positionalDominanceGrade:
          positional?.positionalScore ?? null,
        now,
      });

    return {
      ...valuation,
      positionalRank:
        positional?.positionalRank ?? null,
      positionalPoolSize:
        positional?.playerPoolSize ?? 0,
      pointsAboveReplacement:
        positional?.pointsAboveReplacement ?? null,
      eliteProductionAdvantage:
        positional?.eliteProductionAdvantage ?? null,
      dominancePremium:
        positional?.dominancePremium ?? null,
      projectedPointsPerGame:
        player.production.projectedPointsPerGame,
    };
  });

  players.sort((a, b) =>
    (b.grade ?? -1) - (a.grade ?? -1) ||
    a.name.localeCompare(b.name)
  );

  const ranked = players.map(
    (player, index) => ({
      ...player,
      overallRank:
        player.grade === null
          ? null
          : players.findIndex(
              row => row.grade === player.grade
            ) + 1,
      displayOrder: index + 1,
    })
  );

  return {
    season: input.season,
    calculatedAt:
      new Date(now).toISOString(),
    players: ranked,
    eligiblePlayerCount: ranked.length,
    valuedPlayerCount:
      ranked.filter(
        player => player.grade !== null
      ).length,
    unresolvedPlayerCount:
      ranked.filter(
        player => player.grade === null
      ).length,
    excludedPlayerCount:
      input.players.length - eligible.length,
    lineupSettingsVerified: false,
    historicalCalibrationVerified: false,
    yahooConnectionRequired: false,
    officialRulingsEnabled: false,
  };
}

export type ProprietaryCatalog =
  ReturnType<typeof buildProprietaryCatalog>;

export function evaluateProprietaryCatalogTrade(
  catalog: ProprietaryCatalog,
  sideA: readonly string[],
  sideB: readonly string[],
  now = Date.now()
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    assessment: null,
    officialRulingsEnabled: false,
  });

  const age =
    (now - Date.parse(catalog.calculatedAt)) /
    3600000;

  if (
    !Number.isFinite(age) ||
    age < 0 ||
    age > 48
  ) {
    return unavailable(
      "Player catalog is stale."
    );
  }

  const index = new Map(
    catalog.players.map(
      player => [player.id, player]
    )
  );

  const all = [...sideA, ...sideB];

  if (
    all.some(id => {
      const player = index.get(id);

      return (
        !player ||
        player.grade === null ||
        player.season !== catalog.season
      );
    })
  ) {
    return unavailable(
      "One or more players lack current valuations."
    );
  }

  function assets(ids: readonly string[]) {
    return ids.map(id => {
      const player = index.get(id)!;

      return {
        id,
        name: player.name,
        grade: player.grade!,
      };
    });
  }

  return evaluateStandalonePackage(
    assets(sideA),
    assets(sideB)
  );
}
