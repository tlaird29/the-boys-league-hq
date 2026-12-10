import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

import type {
  NflPlayerWeek,
} from "./nflverse-player-source";

export function matchNflPerformanceIdentities(
  catalog: readonly StandalonePlayer[],
  records: readonly NflPlayerWeek[]
) {
  const index = new Map<
    string,
    StandalonePlayer[]
  >();

  for (const player of catalog) {
    const gsisId = player.gsisId?.trim();

    if (!gsisId) continue;

    const matches = index.get(gsisId) ?? [];

    matches.push(player);

    index.set(gsisId, matches);
  }

  const matched: {
    catalogPlayerId: string;
    gsisId: string;
    record: NflPlayerWeek;
    identityVerified: true;
    matchMethod: "exact-gsis";
  }[] = [];

  const unmatched = new Set<string>();
  const ambiguous = new Set<string>();
  const positionConflicts = new Set<string>();

  for (const record of records) {
    const id = record.playerId.trim();

    const candidates = index.get(id) ?? [];

    if (candidates.length === 0) {
      unmatched.add(id);
      continue;
    }

    if (candidates.length !== 1) {
      ambiguous.add(id);
      continue;
    }

    const player = candidates[0];

    if (player.position !== record.position) {
      positionConflicts.add(id);
      continue;
    }

    matched.push({
      catalogPlayerId: player.id,
      gsisId: id,
      record,
      identityVerified: true,
      matchMethod: "exact-gsis",
    });
  }

  const sourcePlayers = new Set(
    records.map(record => record.playerId.trim())
  );

  const matchedPlayers = new Set(
    matched.map(record => record.gsisId)
  );

  return {
    matched,
    sourcePlayerCount: sourcePlayers.size,
    matchedPlayerCount: matchedPlayers.size,
    matchedRecordCount: matched.length,
    unmatchedPlayerIds: [...unmatched],
    ambiguousPlayerIds: [...ambiguous],
    positionConflictIds: [...positionConflicts],

    identityCoveragePercent:
      sourcePlayers.size === 0
        ? 0
        : Math.round(
            matchedPlayers.size /
            sourcePlayers.size * 10000
          ) / 100,

    yahooConnectionRequired: false,
    officialRulingsEnabled: false,
  };
}