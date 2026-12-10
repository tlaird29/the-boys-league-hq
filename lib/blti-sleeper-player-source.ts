
import "server-only";

export type StandalonePosition =
  | "QB"
  | "RB"
  | "WR"
  | "TE"
  | "DEF"
  | "K";

export type StandalonePlayer = {
  id: string;
  name: string;
  team: string | null;
  position: StandalonePosition;
  active: boolean;
  injuryStatus: string | null;
  status: string | null;
  depthChartOrder: number | null;
  gsisId: string | null;
  yahooId: string | null;
  source: "sleeper";
};

function record(
  value: unknown
): Record<string, unknown> | null {
  return value &&
    typeof value === "object" &&
    !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function stringValue(
  value: unknown
): string | null {
  return typeof value === "string" &&
    value.trim()
    ? value.trim()
    : null;
}

function externalId(
  value: unknown
): string | null {
  if (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0
  ) {
    return String(value);
  }

  return stringValue(value);
}

export function normalizeSleeperPlayers(
  payload: unknown
): StandalonePlayer[] {
  const root = record(payload);

  if (!root) {
    throw new Error("Invalid Sleeper player response.");
  }

  const players: StandalonePlayer[] = [];
  const ids = new Set<string>();

  for (const [key, value] of Object.entries(root)) {
    const row = record(value);

    if (!row) continue;

    const id = stringValue(row.player_id) ?? key;

    const position = stringValue(row.position);

    if (
      !position ||
      !["QB", "RB", "WR", "TE", "DEF", "K"]
        .includes(position)
    ) {
      continue;
    }

    const team = stringValue(row.team);

    const name =
      stringValue(row.full_name) ??
      [
        stringValue(row.first_name),
        stringValue(row.last_name),
      ].filter(Boolean).join(" ");

    const resolvedName =
      name ||
      (position === "DEF" ? `${team ?? id} Defense` : "");

    if (!id || !resolvedName || ids.has(id)) {
      continue;
    }

    ids.add(id);

    const status = stringValue(row.status);

    const active =
      row.active === true ||
      (
        row.active !== false &&
        status?.toLowerCase() === "active"
      ) ||
      position === "DEF";

    players.push({
      id,
      name: resolvedName,
      team,
      position: position as StandalonePosition,
      active,
      injuryStatus: stringValue(row.injury_status),
      status,
      depthChartOrder:
        typeof row.depth_chart_order === "number" &&
        Number.isFinite(row.depth_chart_order)
          ? row.depth_chart_order
          : null,
      gsisId: externalId(row.gsis_id),
      yahooId: externalId(row.yahoo_id),
      source: "sleeper",
    });
  }

  if (!players.length) {
    throw new Error("No valid NFL players returned.");
  }

  return players;
}

export async function loadSleeperPlayerCatalog(
  fetcher: typeof fetch = fetch
) {
  const response = await fetcher(
    "https://api.sleeper.app/v1/players/nfl",
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(20000),
      next: {
        revalidate: 86400,
      },
    }
  );

  if (!response.ok) {
    throw new Error(
      `Sleeper player request failed: ${response.status}`
    );
  }

  const players = normalizeSleeperPlayers(
    await response.json()
  );

  return {
    source: "sleeper" as const,
    retrievedAt: new Date().toISOString(),
    players,
    playerCount: players.length,
    yahooEligibilityVerified: false,
    rosterOwnershipVerified: false,
    attribution: "Player information from Sleeper",
    attributionUrl: "https://sleeper.com/",
  };
}
