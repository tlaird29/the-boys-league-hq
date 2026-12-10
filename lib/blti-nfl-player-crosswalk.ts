import {
  parseNflverseCsv,
} from "./nflverse-player-source";

import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

export const BLTI_CROSSWALK_SOURCE = {
  name: "dynastyprocess-player-identities",
  url:
    "https://raw.githubusercontent.com/" +
    "dynastyprocess/data/master/files/" +
    "db_playerids.csv",
  attribution:
    "Player identity mappings provided by DynastyProcess.",
  attributionUrl:
    "https://github.com/dynastyprocess/data",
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
    ["na", "nan", "null", "none"]
      .includes(cleaned.toLowerCase())
  ) {
    return null;
  }

  return cleaned;
}

function normalizeSleeperId(
  value: string | undefined
) {
  const cleaned = cleanId(value);

  if (!cleaned) return null;

  if (/^\d+$/.test(cleaned)) {
    return cleaned;
  }

  if (/^\d+\.0+$/.test(cleaned)) {
    return cleaned.split(".")[0];
  }

  return null;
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
    header =>
      header.trim().toLowerCase()
  );

  if (
    new Set(headers).size !==
    headers.length
  ) {
    throw new Error(
      "Duplicate crosswalk columns."
    );
  }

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
      normalizeSleeperId(
        row[sleeperIndex]
      );

    if (
      !gsisId ||
      !sleeperId ||
      !/^\d{2}-\d{7}$/.test(gsisId)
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
      headers: {
        Accept:
          "text/csv,text/plain,application/octet-stream",
      },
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
      "raw.githubusercontent.com",
      "github.com",
      "release-assets.githubusercontent.com",
      "objects.githubusercontent.com",
    ].includes(finalUrl.hostname)
  ) {
    throw new Error(
      "Unexpected crosswalk source host."
    );
  }

  const contentLength = Number(
    response.headers.get(
      "content-length"
    ) ?? 0
  );

  if (
    contentLength >
    BLTI_CROSSWALK_SOURCE.maximumBytes
  ) {
    throw new Error(
      "Crosswalk exceeds size limit."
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

  if (entries.length < 1000) {
    throw new Error(
      `Insufficient crosswalk coverage: ${entries.length} entries.`
    );
  }

  return {
    source:
      BLTI_CROSSWALK_SOURCE.name,
    attribution:
      BLTI_CROSSWALK_SOURCE.attribution,
    attributionUrl:
      BLTI_CROSSWALK_SOURCE.attributionUrl,
    retrievedAt:
      new Date().toISOString(),
    entryCount: entries.length,
    entries,
    officialRulingsEnabled: false,
  };
}