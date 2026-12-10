export const STATS_GUY_MARKET_SETTINGS = {
  format: "non_sf_redraft",
  tep: "std",
  passTd: "6pt",
} as const;

export const STATS_GUY_MARKET_URL =
  "https://api.statsguyfantasy.com/api/v1/players" +
  "?tep=std&passTd=6pt";

export type StatsGuyMarketPlayer = {
  id: string;
  name: string;
  position: "QB" | "RB" | "WR" | "TE";
  team: string | null;
  marketValue: number;
  overallRank: number;
};

function asRecord(
  value: unknown
): Record<string, unknown> | null {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  )
    ? value as Record<string, unknown>
    : null;
}

export function parseStatsGuyMarketData(
  payload: unknown,
  retrievedAt: string,
  now = Date.now()
) {
  const root = asRecord(payload);

  if (
    !root ||
    !Array.isArray(root.players) ||
    root.tep !== "std" ||
    root.passTd !== "6pt"
  ) {
    throw new Error(
      "Invalid Stats Guy market settings."
    );
  }

  const dates =
    asRecord(root.valuesAsOf);

  const asOf =
    dates?.non_sf_redraft;

  if (typeof asOf !== "string") {
    throw new Error(
      "Missing redraft market timestamp."
    );
  }

  const ageHours =
    (now - Date.parse(asOf)) /
    3600000;

  if (
    !Number.isFinite(ageHours) ||
    ageHours < 0 ||
    ageHours > 48
  ) {
    throw new Error(
      "Stats Guy redraft market is stale."
    );
  }

  const players:
    StatsGuyMarketPlayer[] = [];

  const seen = new Set<string>();

  let excludedRows = 0;

  for (const entry of root.players) {
    const row = asRecord(entry);

    const values =
      asRecord(row?.value);

    const value =
      values?.non_sf_redraft;

    const position =
      row?.position;

    if (
      !row ||
      typeof row.id !== "string" ||
      !/^\d+$/.test(row.id) ||
      typeof row.name !== "string" ||
      !row.name.trim() ||
      (
        position !== "QB" &&
        position !== "RB" &&
        position !== "WR" &&
        position !== "TE"
      ) ||
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      excludedRows++;
      continue;
    }

    if (seen.has(row.id)) {
      throw new Error(
        "Duplicate Stats Guy player identity."
      );
    }

    seen.add(row.id);

    players.push({
      id: row.id,
      name: row.name,
      position,
      team:
        typeof row.team === "string"
          ? row.team
          : null,
      marketValue: value,
      overallRank: 0,
    });
  }

  if (players.length < 100) {
    throw new Error(
      "Insufficient Stats Guy market coverage."
    );
  }

  players.sort(
    (a, b) =>
      b.marketValue - a.marketValue ||
      a.name.localeCompare(b.name)
  );

  const ranked = players.map(
    (player, index) => ({
      ...player,
      overallRank:
        index > 0 &&
        player.marketValue ===
          players[index - 1].marketValue
          ? players.findIndex(
              row =>
                row.marketValue ===
                player.marketValue
            ) + 1
          : index + 1,
    })
  );

  return {
    source: "stats-guy-fantasy" as const,
    sourceUrl: STATS_GUY_MARKET_URL,
    attribution:
      "Data from Stats Guy Fantasy",
    attributionUrl:
      "https://statsguyfantasy.com",
    settings: STATS_GUY_MARKET_SETTINGS,
    retrievedAt,
    asOf,
    ageHours,
    sourceRows: root.players.length,
    excludedRows,
    playerCount: ranked.length,
    players: ranked,
    passingTouchdownCompatibilityVerified:
      true,
    leagueSizeCompatibilityVerified:
      false,
    receptionCompatibilityVerified:
      false,
    officialRulingsEnabled: false,
  };
}

export type StatsGuyMarketDataset =
  ReturnType<
    typeof parseStatsGuyMarketData
  >;

export async function fetchStatsGuyMarketValues() {
  const response = await fetch(
    STATS_GUY_MARKET_URL,
    {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
      signal:
        AbortSignal.timeout(20000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Stats Guy HTTP ${response.status}`
    );
  }

  const payload: unknown =
    await response.json();

  return parseStatsGuyMarketData(
    payload,
    new Date().toISOString()
  );
}