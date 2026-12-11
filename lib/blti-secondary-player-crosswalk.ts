
import {
  parseNflverseCsv,
} from "./nflverse-player-source";

import type {
  PlayerCrosswalkEntry,
} from "./blti-nfl-player-crosswalk";

export const BLTI_SECONDARY_IDENTITY_SOURCE = {
  name: "nflverse-sleeper-identity-reconciliation",
  url:
    "https://github.com/nflverse/" +
    "nflverse-data/releases/download/" +
    "players/players.csv",
  maximumBytes: 30 * 1024 * 1024,
  officialRulingsEnabled: false,
} as const;

type SleeperIdentity = {
  player_id?: string;
  full_name?: string;
  birth_date?: string;
  position?: string;
  gsis_id?: string | null;
};

function normalizeName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function identityKey(
  name: string,
  birthDate: string,
  position: string
) {
  if (
    !name.trim() ||
    !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) ||
    position !== "K"
  ) {
    return null;
  }

  return [
    normalizeName(name),
    birthDate,
    position,
  ].join(":");
}

export function parseSecondaryPlayerCrosswalk(
  csv: string,
  sleeperPlayers:
    Record<string, SleeperIdentity> = {}
): PlayerCrosswalkEntry[] {
  const [headers, ...rows] =
    parseNflverseCsv(csv);

  if (!headers) {
    throw new Error(
      "Empty secondary identity source."
    );
  }

  const normalized =
    headers.map(value =>
      value.trim().toLowerCase()
    );

  const gsisIndex =
    normalized.indexOf("gsis_id");

  const sleeperIndex =
    normalized.indexOf("sleeper_id");

  const nameIndex =
    normalized.indexOf("display_name");

  const birthIndex =
    normalized.indexOf("birth_date");

  const positionIndex =
    normalized.indexOf("position");

  if (
    gsisIndex < 0 ||
    (
      sleeperIndex < 0 &&
      (
        nameIndex < 0 ||
        birthIndex < 0 ||
        positionIndex < 0
      )
    )
  ) {
    throw new Error(
      "Secondary identity columns unavailable."
    );
  }

  const sleeperIndexByIdentity =
    new Map<string, string[]>();

  for (const [id, player] of
    Object.entries(sleeperPlayers)
  ) {
    if (!/^\d+$/.test(id)) continue;

    if (
      player.player_id &&
      player.player_id !== id
    ) {
      continue;
    }

    const key = identityKey(
      player.full_name ?? "",
      player.birth_date ?? "",
      player.position ?? ""
    );

    if (!key) continue;

    const matches =
      sleeperIndexByIdentity.get(key) ?? [];

    matches.push(id);

    sleeperIndexByIdentity.set(
      key,
      matches
    );
  }

  const registryIdentities =
    new Map<string, Set<string>>();

  if (
    nameIndex >= 0 &&
    birthIndex >= 0 &&
    positionIndex >= 0
  ) {
    for (const row of rows) {
      const key = identityKey(
        row[nameIndex] ?? "",
        row[birthIndex] ?? "",
        row[positionIndex] ?? ""
      );

      const gsisId =
        row[gsisIndex]?.trim() ?? "";

      if (
        !key ||
        !/^\d{2}-\d{7}$/.test(gsisId)
      ) {
        continue;
      }

      const matches =
        registryIdentities.get(key) ??
        new Set<string>();

      matches.add(gsisId);

      registryIdentities.set(
        key,
        matches
      );
    }
  }

  const entries =
    new Map<string, PlayerCrosswalkEntry>();

  for (const row of rows) {
    const gsisId =
      row[gsisIndex]?.trim() ?? "";

    if (
      !/^\d{2}-\d{7}$/.test(gsisId)
    ) {
      continue;
    }

    let sleeperId =
      sleeperIndex >= 0
        ? (
            row[sleeperIndex]?.trim() ?? ""
          ).replace(/\.0+$/, "")
        : "";

    if (
      !/^\d+$/.test(sleeperId) &&
      nameIndex >= 0 &&
      birthIndex >= 0 &&
      positionIndex >= 0
    ) {
      const key = identityKey(
        row[nameIndex] ?? "",
        row[birthIndex] ?? "",
        row[positionIndex] ?? ""
      );

      if (!key) continue;

      const matches =
        sleeperIndexByIdentity.get(key) ?? [];

      const registryMatches =
        registryIdentities.get(key);

      if (
        matches.length !== 1 ||
        registryMatches?.size !== 1
      ) {
        continue;
      }

      sleeperId = matches[0];

      const existingGsis =
        sleeperPlayers[sleeperId]
          ?.gsis_id?.trim();

      if (
        existingGsis &&
        existingGsis !== gsisId
      ) {
        continue;
      }
    }

    if (
      !/^\d+$/.test(sleeperId)
    ) {
      continue;
    }

    entries.set(
      `${sleeperId}:${gsisId}`,
      {
        sleeperId,
        gsisId,
      }
    );
  }

  return [...entries.values()];
}

async function downloadText(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(
      `Identity source HTTP ${response.status}`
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
      "api.sleeper.app",
    ].includes(finalUrl.hostname)
  ) {
    throw new Error(
      "Unexpected identity source host."
    );
  }

  const reader =
    response.body?.getReader();

  if (!reader) {
    throw new Error(
      "Empty identity source."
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
          "Identity source too large."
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

  return chunks.join("");
}

export async function loadSecondaryPlayerCrosswalk() {
  const [csv, sleeperJson] =
    await Promise.all([
      downloadText(
        BLTI_SECONDARY_IDENTITY_SOURCE.url
      ),
      downloadText(
        "https://api.sleeper.app/v1/players/nfl"
      ),
    ]);

  const sleeperPlayers =
    JSON.parse(sleeperJson) as
      Record<string, SleeperIdentity>;

  if (
    !sleeperPlayers ||
    typeof sleeperPlayers !== "object" ||
    Array.isArray(sleeperPlayers)
  ) {
    throw new Error(
      "Invalid Sleeper identity catalog."
    );
  }

  const entries =
    parseSecondaryPlayerCrosswalk(
      csv,
      sleeperPlayers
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

    entryCount: entries.length,

    retrievedAt:
      new Date().toISOString(),

    officialRulingsEnabled: false,
  };
}
