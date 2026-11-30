export const FANTASYCALC_MARKET_SETTINGS = {
  isDynasty: false,
  numQbs: 1,
  numTeams: 10,
  ppr: 1,
} as const;

export type FantasyCalcPosition =
  | "QB"
  | "RB"
  | "WR"
  | "TE";

export type FantasyCalcMarketPlayer = {
  source: "fantasycalc";
  sourcePlayerId: string;
  playerName: string;
  position: FantasyCalcPosition;
  team: string | null;
  sleeperId: string | null;
  espnId: string | null;
  yahooId: string | null;
  marketValue: number;
  overallRank: number | null;
  positionRank: number | null;
  trend30Day: number | null;
  retrievedAt: string;
  readyForOfficialValuation: false;
};

export type FantasyCalcMarketDataset = {
  source: "fantasycalc";
  sourceUrl: string;
  retrievedAt: string;
  settings: typeof FANTASYCALC_MARKET_SETTINGS;
  sourceRows: number;
  eligiblePlayers: number;
  excludedRows: number;
  players: FantasyCalcMarketPlayer[];
  readyForOfficialValuation: false;
};

function asRecord(
  value: unknown
): Record<string, unknown> | null {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return null;
  }

  return value as Record<string, unknown>;
}

function readString(
  value: unknown
): string | null {
  if (
    typeof value === "string" &&
    value.trim().length > 0
  ) {
    return value.trim();
  }

  if (
    typeof value === "number" &&
    Number.isFinite(value)
  ) {
    return String(value);
  }

  return null;
}

function readNumber(
  value: unknown
): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return null;
  }

  return value;
}

function readRank(
  value: unknown
): number | null {
  const rank = readNumber(value);

  if (
    rank === null ||
    !Number.isInteger(rank) ||
    rank < 1
  ) {
    return null;
  }

  return rank;
}

function readPosition(
  value: unknown
): FantasyCalcPosition | null {
  if (
    value === "QB" ||
    value === "RB" ||
    value === "WR" ||
    value === "TE"
  ) {
    return value;
  }

  return null;
}

export function buildFantasyCalcMarketUrl() {
  const settings =
    FANTASYCALC_MARKET_SETTINGS;

  const params = new URLSearchParams({
    isDynasty: String(settings.isDynasty),
    numQbs: String(settings.numQbs),
    numTeams: String(settings.numTeams),
    ppr: String(settings.ppr),
  });

  return (
    "https://api.fantasycalc.com/values/current?" +
    params.toString()
  );
}

export function parseFantasyCalcMarketData(
  payload: unknown,
  retrievedAt: string,
  sourceUrl = buildFantasyCalcMarketUrl()
): FantasyCalcMarketDataset {
  if (!Array.isArray(payload)) {
    throw new Error(
      "FantasyCalc returned an invalid market dataset."
    );
  }

  const players: FantasyCalcMarketPlayer[] = [];

  const seenIds = new Set<string>();

  let excludedRows = 0;

  for (const entry of payload) {
    const row = asRecord(entry);

    const player = asRecord(row?.player);

    if (!row || !player) {
      excludedRows++;
      continue;
    }

    const sourcePlayerId =
      readString(player.id);

    const playerName =
      readString(player.name);

    const position =
      readPosition(player.position);

    const marketValue =
      readNumber(row.value);

    if (
      !sourcePlayerId ||
      !playerName ||
      !position ||
      marketValue === null ||
      marketValue < 0 ||
      seenIds.has(sourcePlayerId)
    ) {
      excludedRows++;
      continue;
    }

    seenIds.add(sourcePlayerId);

    players.push({
      source: "fantasycalc",

      sourcePlayerId,

      playerName,

      position,

      team:
        readString(player.maybeTeam) ??
        readString(player.team),

      sleeperId:
        readString(player.sleeperId),

      espnId:
        readString(player.espnId),

      yahooId:
        readString(player.yahooId),

      marketValue,

      overallRank:
        readRank(row.overallRank),

      positionRank:
        readRank(row.positionRank),

      trend30Day:
        readNumber(row.trend30Day),

      retrievedAt,

      readyForOfficialValuation: false,
    });
  }

  if (players.length === 0) {
    throw new Error(
      "FantasyCalc returned no eligible market players."
    );
  }

  players.sort(
    (a, b) =>
      b.marketValue - a.marketValue ||
      a.playerName.localeCompare(b.playerName)
  );

  return {
    source: "fantasycalc",

    sourceUrl,

    retrievedAt,

    settings: FANTASYCALC_MARKET_SETTINGS,

    sourceRows: payload.length,

    eligiblePlayers: players.length,

    excludedRows,

    players,

    readyForOfficialValuation: false,
  };
}

export async function fetchFantasyCalcMarketValues():
  Promise<FantasyCalcMarketDataset> {
  const sourceUrl =
    buildFantasyCalcMarketUrl();

  const response = await fetch(sourceUrl, {
    method: "GET",

    headers: {
      Accept: "application/json",
    },

    cache: "no-store",

    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error(
      `FantasyCalc request failed: HTTP ${response.status}`
    );
  }

  const payload: unknown =
    await response.json();

  return parseFantasyCalcMarketData(
    payload,
    new Date().toISOString(),
    sourceUrl
  );
}