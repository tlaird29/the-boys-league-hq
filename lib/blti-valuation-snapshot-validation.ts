export const BLTI_SNAPSHOT_POLICY = {
  minimumValuedPlayers: 50,
  maximumAgeHours: 48,
  minimumPreviousCoverage: 0.85,
  officialRulingsEnabled: false,
} as const;

export function validateBltiValuationSnapshot(
  payload: unknown,
  now = Date.now()
) {
  const invalid = (reason: string) => ({
    valid: false as const,
    reason,
  });

  if (
    !payload ||
    typeof payload !== "object"
  ) {
    return invalid("Missing snapshot.");
  }

  const data =
    payload as Record<string, unknown>;

  if (
    data.status !== "experimental" ||
    data.officialRulingsEnabled !== false ||
    data.historicalCalibrationVerified !== false ||
    data.projectionsVerified !== false ||
    typeof data.season !== "number" ||
    !Number.isInteger(data.season) ||
    data.season < 2020 ||
    typeof data.throughWeek !== "number" ||
    !Number.isInteger(data.throughWeek) ||
    data.throughWeek < 1 ||
    data.throughWeek > 18 ||
    typeof data.calculatedAt !== "string" ||
    !Array.isArray(data.players)
  ) {
    return invalid(
      "Invalid snapshot metadata."
    );
  }

  const ageHours =
    (
      now -
      Date.parse(data.calculatedAt)
    ) / 3600000;

  if (
    !Number.isFinite(ageHours) ||
    ageHours < 0
  ) {
    return invalid(
      "Invalid calculation timestamp."
    );
  }

  const ids = new Set<string>();

  let valuedPlayerCount = 0;

  for (const entry of data.players) {
    if (
      !entry ||
      typeof entry !== "object"
    ) {
      return invalid(
        "Invalid player record."
      );
    }

    const player =
      entry as Record<string, unknown>;

    if (
      typeof player.id !== "string" ||
      !player.id.trim() ||
      ids.has(player.id) ||
      typeof player.name !== "string" ||
      !player.name.trim() ||
      typeof player.position !== "string" ||
      ![
        "QB", "RB", "WR",
        "TE", "DEF", "K",
      ].includes(player.position) ||
      player.officialRulingsEnabled !== false
    ) {
      return invalid(
        "Invalid or duplicate player identity."
      );
    }

    ids.add(player.id);

    if (player.grade !== null) {
      if (
        typeof player.grade !== "number" ||
        !Number.isFinite(player.grade) ||
        player.grade < 0 ||
        player.grade > 99.9
      ) {
        return invalid(
          "Invalid BLTI grade."
        );
      }

      valuedPlayerCount++;
    }
  }

  if (
    data.playerCount !==
      data.players.length ||
    data.valuedPlayerCount !==
      valuedPlayerCount ||
    valuedPlayerCount <
      BLTI_SNAPSHOT_POLICY
        .minimumValuedPlayers
  ) {
    return invalid(
      "Insufficient or inconsistent valuation coverage."
    );
  }

  return {
    valid: true as const,

    stale:
      ageHours >
      BLTI_SNAPSHOT_POLICY.maximumAgeHours,

    ageHours,

    season: data.season,

    throughWeek: data.throughWeek,

    calculatedAt: data.calculatedAt,

    playerCount: data.players.length,

    valuedPlayerCount,

    payload: data,

    officialRulingsEnabled: false,
  };
}