import {
  evaluateStandalonePackage,
} from "./blti-standalone-package";

export type WebsiteTradePlayer = {
  id: string;
  name: string;
  position: string;
  grade: number | null;
};

export function evaluateWebsiteTrade(
  players: readonly WebsiteTradePlayer[],
  sideA: readonly string[],
  sideB: readonly string[],
  calculatedAt: string,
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
    (now - Date.parse(calculatedAt)) /
    3600000;

  if (
    !Number.isFinite(ageHours) ||
    ageHours < 0 ||
    ageHours > 48
  ) {
    return unavailable(
      "BLTI grades require refreshing."
    );
  }

  const index = new Map(
    players.map(player => [
      player.id,
      player,
    ])
  );

  if (
    index.size !== players.length
  ) {
    return unavailable(
      "Duplicate valuation identities."
    );
  }

  const selected = [
    ...sideA,
    ...sideB,
  ];

  if (
    selected.some(id => {
      const player = index.get(id);

      return (
        !player ||
        player.grade === null ||
        !Number.isFinite(player.grade)
      );
    })
  ) {
    return unavailable(
      "One or more selected players do not have current BLTI grades."
    );
  }

  const assets = (
    ids: readonly string[]
  ) => ids.map(id => {
    const player = index.get(id)!;

    return {
      id,
      name: player.name,
      grade: player.grade!,
    };
  });

  return evaluateStandalonePackage(
    assets(sideA),
    assets(sideB)
  );
}