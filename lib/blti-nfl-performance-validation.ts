export const BLTI_PERFORMANCE_VALIDATION =
  Object.freeze({
    minimumPlayers: 100,
    minimumIdentityCoverage: 90,
    staleAfterHours: 48,
    positions: [
      "QB",
      "RB",
      "WR",
      "TE",
    ] as const,
    officialRulingsEnabled: false,
  });

export type StoredPerformancePlayer = {
  id: string;
  playerId: string;
  name: string;
  position: "QB" | "RB" | "WR" | "TE";
  team: string | null;
  gsisId: string;
  active: boolean;
  identityVerified: true;
  actualPointsPerGame: number;
  projectedPointsPerGame: null;
  projectionsVerified: false;
  grade: null;
};

export type StoredPerformanceSnapshot = {
  status: "experimental";
  source: "nflverse";
  season: number;
  throughWeek: number;
  latestSourceWeek: number;
  retrievedAt: string;
  playerCount: number;
  identityCoveragePercent: number;
  players: StoredPerformancePlayer[];
  officialRulingsEnabled: false;
};

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export function validateStoredPerformance(
  payload: unknown,
  season: number,
  throughWeek: number,
  now = Date.now()
) {
  const issues: string[] = [];

  const positionCounts = {
    QB: 0,
    RB: 0,
    WR: 0,
    TE: 0,
  };

  const invalid = () => ({
    valid: false as const,
    issues,
    positionCounts,
  });

  if (!isObject(payload)) {
    issues.push(
      "Performance payload missing."
    );

    return invalid();
  }

  if (
    payload.status !== "experimental" ||
    payload.source !== "nflverse" ||
    payload.officialRulingsEnabled !== false
  ) {
    issues.push(
      "Unexpected source or authorization status."
    );
  }

  if (
    payload.season !== season ||
    payload.throughWeek !== throughWeek ||
    payload.latestSourceWeek !== throughWeek
  ) {
    issues.push(
      "Performance period mismatch."
    );
  }

  if (
    typeof payload.identityCoveragePercent !==
      "number" ||
    !Number.isFinite(
      payload.identityCoveragePercent
    ) ||
    payload.identityCoveragePercent <
      BLTI_PERFORMANCE_VALIDATION
        .minimumIdentityCoverage ||
    payload.identityCoveragePercent > 100
  ) {
    issues.push(
      "Insufficient identity coverage."
    );
  }

  const retrievedAt =
    typeof payload.retrievedAt === "string"
      ? Date.parse(payload.retrievedAt)
      : NaN;

  const age = now - retrievedAt;

  if (
    !Number.isFinite(age) ||
    age < 0
  ) {
    issues.push(
      "Invalid performance retrieval timestamp."
    );
  }

  if (
    !Array.isArray(payload.players) ||
    payload.players.length <
      BLTI_PERFORMANCE_VALIDATION
        .minimumPlayers ||
    payload.playerCount !==
      payload.players.length
  ) {
    issues.push(
      "Insufficient or inconsistent player coverage."
    );

    return invalid();
  }

  const ids = new Set<string>();
  const gsisIds = new Set<string>();

  for (const player of payload.players) {
    if (!isObject(player)) {
      issues.push(
        "Invalid player profile."
      );

      continue;
    }

    if (
      typeof player.id !== "string" ||
      !player.id.trim() ||
      player.playerId !== player.id ||
      ids.has(player.id) ||
      typeof player.gsisId !== "string" ||
      !player.gsisId.trim() ||
      gsisIds.has(player.gsisId) ||
      typeof player.name !== "string" ||
      !player.name.trim() ||
      typeof player.active !== "boolean" ||
      (
        player.team !== null &&
        typeof player.team !== "string"
      ) ||
      player.identityVerified !== true ||
      typeof player.actualPointsPerGame !==
        "number" ||
      !Number.isFinite(
        player.actualPointsPerGame
      ) ||
      player.projectedPointsPerGame !== null ||
      player.projectionsVerified !== false ||
      player.grade !== null
    ) {
      issues.push(
        "Invalid or duplicate player identity."
      );

      continue;
    }

    const position = player.position;

    if (
      position !== "QB" &&
      position !== "RB" &&
      position !== "WR" &&
      position !== "TE"
    ) {
      issues.push(
        "Unsupported performance position."
      );

      continue;
    }

    ids.add(player.id);
    gsisIds.add(player.gsisId);

    positionCounts[position]++;
  }

  for (
    const position of
    BLTI_PERFORMANCE_VALIDATION.positions
  ) {
    if (positionCounts[position] === 0) {
      issues.push(
        `Missing position coverage: ${position}`
      );
    }
  }

  if (issues.length) {
    return invalid();
  }

  return {
    valid: true as const,
    issues,
    positionCounts,
    stale:
      age >
      BLTI_PERFORMANCE_VALIDATION
        .staleAfterHours * 3600000,
    ageHours:
      Math.round(
        age / 3600000 * 100
      ) / 100,
    snapshot:
      payload as unknown as
        StoredPerformanceSnapshot,
    officialRulingsEnabled: false,
  };
}