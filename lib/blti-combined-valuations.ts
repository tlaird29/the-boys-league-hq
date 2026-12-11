import type {
  ExperimentalBltiCatalog,
} from "./blti-experimental-grades";

import type {
  buildSupplementalBltiValuations,
} from "./blti-supplemental-valuations";

import type {
  buildBltiLiveKickerGrades,
} from "./blti-live-kicker-grades";

type SupplementalCatalog =
  ReturnType<typeof buildSupplementalBltiValuations>;

type KickerCatalog =
  ReturnType<typeof buildBltiLiveKickerGrades>;

export function combineBltiValuations(
  primary: ExperimentalBltiCatalog,
  supplemental: SupplementalCatalog,
  kickers?: KickerCatalog
) {
  type PrimaryPlayer =
    ExperimentalBltiCatalog["players"][number];

  type SupplementalPlayer =
    SupplementalCatalog["players"][number];

  type CombinedPlayer =
    | PrimaryPlayer
    | SupplementalPlayer;

  const index =
    new Map<string, CombinedPlayer>();

  for (const player of primary.players) {
    if (index.has(player.id)) {
      throw new Error(
        "Duplicate primary player identity."
      );
    }

    index.set(player.id, player);
  }

  let supplementalAddedCount = 0;
  let supplementalResolvedCount = 0;

  for (const player of supplemental.players) {
    const existing = index.get(player.id);

    if (!existing) {
      index.set(player.id, player);

      if (player.grade !== null) {
        supplementalAddedCount++;
      }

      continue;
    }

    if (existing.position !== player.position) {
      throw new Error(
        "Conflicting supplemental identity."
      );
    }

    if (
      existing.grade === null &&
      player.grade !== null
    ) {
      index.set(player.id, player);
      supplementalResolvedCount++;
    }
  }

  const kickerIndex = new Map(
    (
      kickers?.status === "experimental"
        ? kickers.players
        : []
    ).map(player => [player.id, player])
  );

  let kickerResolvedCount = 0;

  const merged = [...index.values()].map(
    player => {
      const kicker = kickerIndex.get(player.id);

      if (
        !kicker ||
        player.position !== "K" ||
        player.injuryMultiplier === null ||
        player.injuryMultiplier === 0
      ) {
        return player;
      }

      if (player.grade === null) {
        kickerResolvedCount++;
      }

      return {
        ...player,

        grade: Math.round(
          kicker.grade *
          player.injuryMultiplier *
          10
        ) / 10,

        performanceGrade: kicker.grade,

        positionalRank:
          kicker.positionalRank,

        positionalPoolSize:
          kicker.positionalPoolSize,

        pointsAboveReplacement:
          kicker.pointsAboveReplacement,

        actualPointsPerGame:
          kicker.actualPointsPerGame,

        estimatedPointsPerGame:
          kicker.estimatedPointsPerGame,

        recordedGames:
          kicker.recordedGames,

        valuationReason:
          "Experimental league-specific kicker performance.",

        valuationMethod:
          "special-teams-performance",

        confidence: "experimental",

        evidenceConfidence:
          "performance-only",

        officialRulingsEnabled: false,
      };
    }
  );

  const eliteKickers = new Set(
    [...kickerIndex.values()]
      .filter(player =>
        player.positionalRank <= 3
      )
      .map(player => player.id)
  );

  const eliteDefenses = new Set(
    merged
      .filter(player =>
        player.position === "DEF" &&
        player.grade !== null &&
        player.grade > 0
      )
      .sort((a, b) =>
        (b.grade ?? 0) -
        (a.grade ?? 0) ||
        a.id.localeCompare(b.id)
      )
      .slice(0, 3)
      .map(player => player.id)
  );

  const normalized = merged.map(player => {
    if (player.grade === null) {
      return player;
    }

    if (
      !Number.isFinite(player.grade) ||
      player.grade < 0
    ) {
      return {
        ...player,
        grade: null,
        valuationReason:
          "Invalid valuation evidence.",
        confidence: "unavailable",
        evidenceConfidence: "unavailable",
      };
    }

    let maximum = 99.9;

    switch (player.position) {
      case "K":
        maximum =
          eliteKickers.has(player.id)
            ? 15
            : 3;
        break;

      case "DEF":
        maximum =
          eliteDefenses.has(player.id)
            ? 20
            : 8;
        break;

      case "QB":
        maximum = 80;
        break;

      case "TE":
        maximum = 95;
        break;

      case "WR":
        maximum = 97;
        break;
    }

    if (
      player.position === "RB" ||
      player.position === "WR"
    ) {
      const exceptionalProduction =
        player.positionalRank === 1 &&
        "recordedGames" in player &&
        (player.recordedGames ?? 0) >= 8 &&
        (player.pointsAboveReplacement ?? 0) >= 15 &&
        (player.dominancePremium ?? 0) >= 40 &&
        player.externalSourceCount >= 2;

      if (!exceptionalProduction) {
        maximum = Math.min(maximum, 95);
      }
    }

    const grade =
      Math.round(
        Math.min(maximum, player.grade) * 10
      ) / 10;

    return {
      ...player,
      grade,
      officialRulingsEnabled: false,
    };
  });

  const sorted = normalized.sort(
    (a, b) =>
      (b.grade ?? -1) -
      (a.grade ?? -1) ||
      a.name.localeCompare(b.name)
  );

  const players = sorted.map(player => ({
    ...player,

    overallRank:
      player.grade === null
        ? null
        : sorted.findIndex(
            row => row.grade === player.grade
          ) + 1,
  }));

  const valuedPlayerCount =
    players.filter(
      player => player.grade !== null
    ).length;

  const unresolvedReasons =
    new Map<string, number>();

  for (const player of players) {
    if (player.grade !== null) continue;

    const reason = player.valuationReason;

    unresolvedReasons.set(
      reason,
      (unresolvedReasons.get(reason) ?? 0) + 1
    );
  }

  return {
    ...primary,

    players,

    playerCount: players.length,

    valuedPlayerCount,

    unresolvedPlayerCount:
      players.length - valuedPlayerCount,

    zeroValuePlayerCount:
      players.filter(
        player => player.grade === 0
      ).length,

    positiveValuePlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.grade > 0
      ).length,

    limitedEvidencePlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          [
            "limited",
            "market-only",
            "performance-only",
          ].includes(
            player.evidenceConfidence
          )
      ).length,

    injuryAdjustedPlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.injuryMultiplier !== null &&
          player.injuryMultiplier < 1
      ).length,

    unresolvedInjuryPlayerCount:
      players.filter(
        player =>
          player.injuryMultiplier === null
      ).length,

    supplementalAddedCount,

    supplementalResolvedCount,

    kickerResolvedCount,

    marketOnlyValuedPlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.evidenceConfidence ===
            "market-only"
      ).length,

    performanceOnlyValuedPlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.evidenceConfidence ===
            "performance-only"
      ).length,

    sourceCoverage:
      [0, 1, 2, 3].map(sourceCount => ({
        sourceCount,

        total: players.filter(
          player =>
            player.externalSourceCount ===
            sourceCount
        ).length,

        valued: players.filter(
          player =>
            player.externalSourceCount ===
              sourceCount &&
            player.grade !== null
        ).length,
      })),

    unresolvedReasons:
      [...unresolvedReasons.entries()]
        .map(([reason, count]) => ({
          reason,
          count,
        }))
        .sort((a, b) => b.count - a.count),

    positionCoverage:
      ["QB", "RB", "WR", "TE", "DEF", "K"]
        .map(position => ({
          position,

          total: players.filter(
            player =>
              player.position === position
          ).length,

          valued: players.filter(
            player =>
              player.position === position &&
              player.grade !== null
          ).length,
        })),

    historicalCalibrationVerified: false,

    projectionsVerified: false,

    officialRulingsEnabled: false,
  };
}
