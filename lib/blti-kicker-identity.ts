
import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

import {
  enrichPlayerCatalog,
  type PlayerCrosswalkEntry,
} from "./blti-nfl-player-crosswalk";

export function resolveBltiKickerIdentities(
  catalog: readonly StandalonePlayer[],
  entries: readonly PlayerCrosswalkEntry[]
) {
  const enriched =
    enrichPlayerCatalog(
      catalog,
      entries
    );

  const candidates =
    new Map<string, StandalonePlayer[]>();

  for (const player of enriched.players) {
    if (!player.gsisId) continue;

    const matches =
      candidates.get(player.gsisId) ?? [];

    matches.push(player);

    candidates.set(
      player.gsisId,
      matches
    );
  }

  const identities =
    new Map<string, StandalonePlayer>();

  let ambiguousKickerCount = 0;

  for (const [gsisId, matches] of candidates) {
    if (
      !matches.some(
        player => player.position === "K"
      )
    ) {
      continue;
    }

    if (matches.length !== 1) {
      ambiguousKickerCount++;
      continue;
    }

    identities.set(
      gsisId,
      matches[0]
    );
  }

  return {
    identities,

    matchedKickerCount:
      identities.size,

    enrichedKickerCount:
      enriched.players.filter(
        player =>
          player.position === "K" &&
          player.gsisId !== null &&
          catalog.some(
            original =>
              original.id === player.id &&
              !original.gsisId
          )
      ).length,

    ambiguousKickerCount,

    crosswalkConflictCount:
      enriched.conflictCount,

    crosswalkAmbiguousCount:
      enriched.ambiguousCount,

    officialRulingsEnabled: false,
  };
}
