import {
  evaluateStandalonePackage,
} from "./blti-standalone-package";

import type {
  ExperimentalBltiCatalog,
} from "./blti-experimental-grades";

export function evaluateExperimentalBltiTrade(
  catalog: ExperimentalBltiCatalog,
  sideA: readonly string[],
  sideB: readonly string[],
  now = Date.now()
) {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    assessment: null,
    officialRulingsEnabled: false,
  });

  const ageHours =
    (
      now -
      Date.parse(catalog.calculatedAt)
    ) / 3600000;

  if (
    !Number.isFinite(ageHours) ||
    ageHours < 0 ||
    ageHours > 48
  ) {
    return unavailable(
      "BLTI player grades are stale."
    );
  }

  const index = new Map(
    catalog.players.map(
      player => [
        player.id,
        player,
      ]
    )
  );

  const ids = [...sideA, ...sideB];

  if (
    ids.some(id => {
      const player = index.get(id);

      return (
        !player ||
        player.grade === null
      );
    })
  ) {
    return unavailable(
      "One or more players lack BLTI grades."
    );
  }

  const assets = (
    selected: readonly string[]
  ) => selected.map(id => {
    const player = index.get(id)!;

    return {
      id: player.id,
      name: player.name,
      grade: player.grade!,
    };
  });

  const result =
    evaluateStandalonePackage(
      assets(sideA),
      assets(sideB)
    );

  return {
    ...result,

    maximumTradeGap: 25,

    includeWaiverAdditionValues: false,

    historicalCalibrationVerified: false,

    rosterOwnershipVerified: false,

    officialRulingsEnabled: false,
  };
}