import {
  parseNflverseCsv,
} from "./nflverse-player-source";

import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

export const BLTI_CROSSWALK_SOURCE = {
  name: "nflverse-player-identities",
  url:
    "https://github.com/nflverse/" +
    "nflverse-data/releases/download/" +
    "players/players.csv",
  maximumBytes: 30 * 1024 * 1024,
  timeoutMs: 30000,
  officialRulingsEnabled: false,
} as const;

export type PlayerCrosswalkEntry = {
  sleeperId: string;
  gsisId: string;
};

function cleanId(
  value: string | undefined
) {
  const cleaned = value?.trim();

  if (
    !cleaned ||
    ["NA", "NaN", "null"].includes(cleaned)
  ) {
    return null;
  }

  return cleaned;
}

export function parsePlayerCrosswalk(
  csv: string
): PlayerCrosswalkEntry[] {
  const rows = parseNflverseCsv(csv);

  if (rows.length < 2) {
    throw new Error(
      "Player crosswalk is empty."
    );
  }

  const headers = rows[0].map(
    header => header.trim()
  );

  const gsisIndex =
    headers.indexOf("gsis_id");

  const sleeperIndex =
    headers.indexOf("sleeper_id");

  if (
    gsisIndex < 0 ||
    sleeperIndex < 0
  ) {
    throw new Error(
      "Required crosswalk columns missing. " +
      `Available columns: ${headers.join(", ")}`
    );
  }

  const entries: PlayerCrosswalkEntry[] = [];

  const seen = new Set<string>();

  for (const row of rows.slice(1)) {
    const gsisId =
      cleanId(row[gsisIndex]);

    const sleeperId =
      cleanId(row[sleeperIndex]);

    if (
      !gsisId ||
      !sleeperId ||
      !/^\d{2}-\d{7}$/.test(gsisId) ||
      !/^\d+$/.test(sleeperId)
    ) {
      continue;
    }

    const key =
      `${sleeperId}:${gsisId}`;

    if (seen.has(key)) continue;

    seen.add(key);

    entries.push({
      sleeperId,
      gsisId,
    });
  }

  if (!entries.length) {
    throw new Error(
      "No usable player identity mappings."
    );
  }

  return entries;
}

export function enrichPlayerCatalog(
  catalog: readonly StandalonePlayer[],
  entries: readonly PlayerCrosswalkEntry[]
) {
  const bySleeper =
    new Map<string, Set<string>>();

  const byGsis =
    new Map<string, Set<string>>();

  for (const entry of entries) {
    const gsisIds =
      bySleeper.get(entry.sleeperId) ??
      new Set<string>();

    gsisIds.add(entry.gsisId);

    bySleeper.set(
      entry.sleeperId,
      gsisIds
    );

    const sleeperIds =
      byGsis.get(entry.gsisId) ??
      new Set<string>();

    sleeperIds.add(entry.sleeperId);

    byGsis.set(
      entry.gsisId,
      sleeperIds
    );
  }

  let enrichedCount = 0;
  let conflictCount = 0;
  let ambiguousCount = 0;

  const players = catalog.map(player => {
    const candidates =
      bySleeper.get(player.id);

    if (!candidates?.size) {
      return player;
    }

    if (candidates.size !== 1) {
      ambiguousCount++;

      return {
        ...player,
        gsisId: null,
      };
    }

    const gsisId =
      [...candidates][0];

    if (
      byGsis.get(gsisId)?.size !== 1
    ) {
      ambiguousCount++;

      return {
        ...player,
        gsisId: null,
      };
    }

    if (
      player.gsisId &&
      player.gsisId !== gsisId
    ) {
      conflictCount++;

      return {
        ...player,
        gsisId: null,
      };
    }

    if (player.gsisId === gsisId) {
      return player;
    }

    enrichedCount++;

    return {
      ...player,
      gsisId,
    };
  });

  return {
    players,
    enrichedCount,
    conflictCount,
    ambiguousCount,
    officialRulingsEnabled: false,
  };
}

export async function loadPlayerCrosswalk(
  fetcher: typeof fetch = fetch
) {
  const response = await fetcher(
    BLTI_CROSSWALK_SOURCE.url,
    {
      method: "GET",
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(
        BLTI_CROSSWALK_SOURCE.timeoutMs
      ),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Crosswalk HTTP ${response.status}`
    );
  }

  const finalUrl =
    new URL(response.url);

  if (
    finalUrl.protocol !== "https:" ||
    ![
      "github.com",
      "release-assets.githubusercontent.com",
      "objects.githubusercontent.com",
    ].includes(finalUrl.hostname)
  ) {
    throw new Error(
      "Unexpected crosswalk source host."
    );
  }

  const reader =
    response.body?.getReader();

  if (!reader) {
    throw new Error(
      "Crosswalk response is empty."
    );
  }

  const decoder =
    new TextDecoder("utf-8", {
      fatal: true,
    });

  let bytes = 0;

  const chunks: string[] = [];

  try {
    while (true) {
      const {
        done,
        value,
      } = await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (
        bytes >
        BLTI_CROSSWALK_SOURCE.maximumBytes
      ) {
        await reader.cancel();

        throw new Error(
          "Crosswalk exceeds size limit."
        );
      }

      chunks.push(
        decoder.decode(value, {
          stream: true,
        })
      );
    }

    chunks.push(decoder.decode());
  } finally {
    reader.releaseLock();
  }

  const entries =
    parsePlayerCrosswalk(
      chunks.join("")
    );

  return {
    source:
      BLTI_CROSSWALK_SOURCE.name,
    retrievedAt:
      new Date().toISOString(),
    entryCount: entries.length,
    entries,
    officialRulingsEnabled: false,
  };
}