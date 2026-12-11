
import {
  parseNflverseCsv,
} from "./nflverse-player-source";

import type {
  PlayerCrosswalkEntry,
} from "./blti-nfl-player-crosswalk";

export const BLTI_SECONDARY_IDENTITY_SOURCE = {
  name: "nflverse-player-registry",

  url:
    "https://github.com/nflverse/" +
    "nflverse-data/releases/download/" +
    "players/players.csv",

  maximumBytes: 30 * 1024 * 1024,

  officialRulingsEnabled: false,
} as const;

export function parseSecondaryPlayerCrosswalk(
  csv: string
): PlayerCrosswalkEntry[] {
  const [headers, ...rows] =
    parseNflverseCsv(csv);

  if (!headers) {
    throw new Error(
      "Empty secondary identity source."
    );
  }

  const normalized =
    headers.map(
      value =>
        value.trim().toLowerCase()
    );

  const gsisIndex =
    normalized.indexOf("gsis_id");

  const sleeperIndex =
    normalized.indexOf("sleeper_id");

  if (
    gsisIndex < 0 ||
    sleeperIndex < 0
  ) {
    throw new Error(
      "Secondary identity columns unavailable."
    );
  }

  const entries:
    PlayerCrosswalkEntry[] = [];

  const seen = new Set<string>();

  for (const row of rows) {
    const gsisId =
      row[gsisIndex]?.trim() ?? "";

    const sleeperId =
      (
        row[sleeperIndex]?.trim() ?? ""
      ).replace(/\.0+$/, "");

    if (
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

  return entries;
}

export async function loadSecondaryPlayerCrosswalk() {
  const response = await fetch(
    BLTI_SECONDARY_IDENTITY_SOURCE.url,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Secondary identity HTTP ${response.status}`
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
      "Unexpected secondary source host."
    );
  }

  const reader =
    response.body?.getReader();

  if (!reader) {
    throw new Error(
      "Secondary identity source empty."
    );
  }

  const decoder =
    new TextDecoder("utf-8", {
      fatal: true,
    });

  const chunks: string[] = [];

  let bytes = 0;

  try {
    while (true) {
      const { done, value } =
        await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (
        bytes >
        BLTI_SECONDARY_IDENTITY_SOURCE
          .maximumBytes
      ) {
        await reader.cancel();

        throw new Error(
          "Secondary identity source too large."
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
    parseSecondaryPlayerCrosswalk(
      chunks.join("")
    );

  if (!entries.length) {
    throw new Error(
      "No secondary identity mappings."
    );
  }

  return {
    source:
      BLTI_SECONDARY_IDENTITY_SOURCE.name,

    entries,

    entryCount:
      entries.length,

    retrievedAt:
      new Date().toISOString(),

    officialRulingsEnabled: false,
  };
}
