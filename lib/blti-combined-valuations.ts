import type {
  ExperimentalBltiCatalog,
} from "./blti-experimental-grades";

import type {
  buildSupplementalBltiValuations,
} from "./blti-supplemental-valuations";

type SupplementalCatalog =
  ReturnType<
    typeof buildSupplementalBltiValuations
  >;

export function combineBltiValuations(
  primary: ExperimentalBltiCatalog,
  supplemental: SupplementalCatalog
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
    const existing =
      index.get(player.id);

    if (!existing) {
      index.set(player.id, player);

      if (player.grade !== null) {
        supplementalAddedCount++;
      }

      continue;
    }

    if (
      existing.position !== player.position
    ) {
      throw new Error(
        "Conflicting supplemental player identity."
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

  const sorted =
    [...index.values()].sort(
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
            row =>
              row.grade === player.grade
          ) + 1,
  }));

  const valuedPlayerCount =
    players.filter(
      player => player.grade !== null
    ).length;

  return {
    ...primary,

    players,

    playerCount:
      players.length,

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
          player.evidenceConfidence ===
            "limited" ||
          player.evidenceConfidence ===
            "market-only"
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

    marketOnlyValuedPlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.evidenceConfidence ===
            "market-only"
      ).length,

    positionCoverage:
      ["QB", "RB", "WR", "TE", "DEF", "K"]
        .map(position => ({
          position,

          total:
            players.filter(
              player =>
                player.position === position
            ).length,

          valued:
            players.filter(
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