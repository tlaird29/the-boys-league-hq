import type {
  StandalonePlayer,
  StandalonePosition,
} from "./blti-sleeper-player-source";

export const BLTI_CATALOG_POLICY = {
  refreshHours: 24,
  staleAfterHours: 48,
  minimumPlayers: 500,
  minimumPreviousCoverage: 0.9,
  minimumPositionCounts: {
    QB: 32,
    RB: 64,
    WR: 96,
    TE: 32,
    DEF: 32,
    K: 32,
  },
} as const;

export function validateBltiPlayerCatalog(
  players: readonly StandalonePlayer[],
  previousCount = 0
) {
  const issues: string[] = [];

  const counts: Record<StandalonePosition, number> = {
    QB: 0,
    RB: 0,
    WR: 0,
    TE: 0,
    DEF: 0,
    K: 0,
  };

  const ids = new Set<string>();
  const defenses = new Set<string>();

  for (const player of players) {
    if (
      !player.id ||
      !player.name ||
      ids.has(player.id) ||
      !Object.hasOwn(counts, player.position) ||
      player.source !== "sleeper"
    ) {
      issues.push("Invalid or duplicate player identity.");
      continue;
    }

    ids.add(player.id);
    counts[player.position]++;

    if (player.position === "DEF") {
      defenses.add(player.team ?? player.id);
    }
  }

  if (players.length < BLTI_CATALOG_POLICY.minimumPlayers) {
    issues.push("Incomplete NFL player catalog.");
  }

  if (
    previousCount > 0 &&
    players.length <
      previousCount * BLTI_CATALOG_POLICY.minimumPreviousCoverage
  ) {
    issues.push("Unexpected player coverage reduction.");
  }

  for (const position of Object.keys(counts) as StandalonePosition[]) {
    if (
      counts[position] <
      BLTI_CATALOG_POLICY.minimumPositionCounts[position]
    ) {
      issues.push(`Insufficient ${position} coverage.`);
    }
  }

  if (defenses.size !== 32) {
    issues.push("Incomplete or unexpected NFL defense coverage.");
  }

  return {
    valid: issues.length === 0,
    issues: [...new Set(issues)],
    playerCount: players.length,
    positionCounts: counts,
  };
}

export function isBltiCatalogFresh(
  retrievedAt: string,
  now = Date.now()
) {
  const age = now - Date.parse(retrievedAt);

  return (
    Number.isFinite(age) &&
    age >= 0 &&
    age < BLTI_CATALOG_POLICY.staleAfterHours * 3600000
  );
}