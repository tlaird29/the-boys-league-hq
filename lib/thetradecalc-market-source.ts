export const THETRADECALC_POLICY = {
  source: "thetradecalc",
  url: "https://thetradecalc.com/api/v1/values?mode=redraft",
  attribution: "Values by TheTradeCalc",
  attributionUrl: "https://thetradecalc.com",
  maximumFeedAgeHours: 48,
  minimumPlayers: 100,
  baselineTeams: 12,
  leagueTeams: 10,
  independentMarketSource: false,
  underlyingFreshnessVerified: false,
  officialRulingsEnabled: false,
} as const;

type Position = "QB" | "RB" | "WR" | "TE";

type Player = {
  id: string;
  name: string;
  position: Position;
  team: string;
  value: number;
};

function record(value: unknown) {
  return typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function validPosition(value: unknown): value is Position {
  return value === "QB" ||
    value === "RB" ||
    value === "WR" ||
    value === "TE";
}

function identityKey(
  name: string,
  position: string,
  team: string
) {
  const normalizedName = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  return [
    normalizedName,
    position.toUpperCase(),
    team.trim().toUpperCase(),
  ].join("|");
}

export function parseTheTradeCalc(
  payload: unknown,
  now = Date.now()
) {
  const root = record(payload);

  if (
    !root ||
    root.mode !== "redraft" ||
    typeof root.generated !== "string" ||
    typeof root.baseline !== "string" ||
    !Array.isArray(root.values)
  ) {
    throw new Error("Invalid TheTradeCalc feed.");
  }

  const baseline = root.baseline.toLowerCase();

  if (
    !baseline.includes("1qb") ||
    !baseline.includes("12 teams") ||
    !baseline.includes("ppr") ||
    !baseline.includes("no te premium")
  ) {
    throw new Error("Unexpected source baseline.");
  }

  const attribution = record(root.attribution);

  if (
    attribution?.required !== true ||
    attribution.text !== THETRADECALC_POLICY.attribution ||
    attribution.url !== THETRADECALC_POLICY.attributionUrl
  ) {
    throw new Error("Unexpected attribution terms.");
  }

  const ageHours =
    (now - Date.parse(root.generated)) / 3600000;

  if (
    !Number.isFinite(ageHours) ||
    ageHours < 0 ||
    ageHours > THETRADECALC_POLICY.maximumFeedAgeHours
  ) {
    throw new Error("TheTradeCalc feed is stale.");
  }

  const players: Player[] = [];
  const ids = new Set<string>();

  for (const entry of root.values) {
    const row = record(entry);

    if (
      !row ||
      row.type !== "player" ||
      typeof row.id !== "string" ||
      !row.id.trim() ||
      typeof row.name !== "string" ||
      !row.name.trim() ||
      !validPosition(row.position) ||
      typeof row.team !== "string" ||
      !row.team.trim() ||
      typeof row.value !== "number" ||
      !Number.isFinite(row.value) ||
      row.value < 0
    ) {
      continue;
    }

    if (ids.has(row.id)) {
      throw new Error("Duplicate source player ID.");
    }

    ids.add(row.id);

    players.push({
      id: row.id,
      name: row.name,
      position: row.position,
      team: row.team,
      value: row.value,
    });
  }

  const maximumValue = Math.max(
    0,
    ...players.map(player => player.value)
  );

  if (
    players.length < THETRADECALC_POLICY.minimumPlayers ||
    maximumValue <= 0
  ) {
    throw new Error("Insufficient source coverage.");
  }

  return {
    source: THETRADECALC_POLICY.source,
    generated: root.generated,
    baseline: root.baseline,
    ageHours,
    maximumValue,
    players,
    underlyingFreshnessVerified: false,
    independentMarketSource: false,
    officialRulingsEnabled: false,
  } as const;
}

export type TheTradeCalcDataset =
  ReturnType<typeof parseTheTradeCalc>;

export async function fetchTheTradeCalc() {
  const response = await fetch(
    THETRADECALC_POLICY.url,
    {
      headers: {
        Accept: "application/json",
      },
      next: {
        revalidate: 600,
      },
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `TheTradeCalc HTTP ${response.status}`
    );
  }

  return parseTheTradeCalc(await response.json());
}

type CatalogPlayer = {
  id: string;
  name: string;
  position: string;
  team: string | null;
  grade: number | null;
};

export function buildTheTradeCalcEvidence(
  catalog: readonly CatalogPlayer[],
  dataset: TheTradeCalcDataset | null,
  now = Date.now()
) {
  const index = new Map<string, Player[]>();
  const catalogCounts = new Map<string, number>();

  const ageHours = dataset
    ? (now - Date.parse(dataset.generated)) / 3600000
    : null;

  const usable =
    dataset !== null &&
    ageHours !== null &&
    Number.isFinite(ageHours) &&
    ageHours >= 0 &&
    ageHours <= THETRADECALC_POLICY.maximumFeedAgeHours;

  if (usable && dataset) {
    for (const player of dataset.players) {
      const key = identityKey(
        player.name,
        player.position,
        player.team
      );

      const existing = index.get(key) ?? [];
      existing.push(player);
      index.set(key, existing);
    }
  }

  for (const player of catalog) {
    if (!player.team) continue;

    const key = identityKey(
      player.name,
      player.position,
      player.team
    );

    catalogCounts.set(
      key,
      (catalogCounts.get(key) ?? 0) + 1
    );
  }

  const matches = catalog.flatMap(player => {
    if (
      !usable ||
      !dataset ||
      !player.team ||
      !validPosition(player.position)
    ) {
      return [];
    }

    const key = identityKey(
      player.name,
      player.position,
      player.team
    );

    const candidates = index.get(key) ?? [];

    if (
      candidates.length !== 1 ||
      catalogCounts.get(key) !== 1
    ) {
      return [];
    }

    const source = candidates[0];

    const supplementalGrade =
      Math.round(
        source.value /
        dataset.maximumValue * 1000
      ) / 10;

    return [{
      playerId: player.id,
      name: player.name,
      sourcePlayerId: source.id,
      supplementalGrade,
      bltiGrade: player.grade,
      gradeDifference: player.grade === null
        ? null
        : Math.round(
            (player.grade - supplementalGrade) * 10
          ) / 10,
      identityMethod: "unique-name-position-team",
      providerIdentityVerified: false,
      usedInGrade: false,
      officialRulingsEnabled: false,
    }];
  });

  return {
    status: usable
      ? "supplemental"
      : "unavailable",
    source: THETRADECALC_POLICY.source,
    attribution: THETRADECALC_POLICY.attribution,
    attributionUrl: THETRADECALC_POLICY.attributionUrl,
    generated: usable
      ? dataset?.generated ?? null
      : null,
    matchedPlayerCount: matches.length,
    matchedValuedPlayerCount: matches.filter(
      player => player.bltiGrade !== null
    ).length,
    underlyingFreshnessVerified: false,
    leagueCompatibilityVerified: false,
    independentMarketSource: false,
    usedInGrade: false,
    officialRulingsEnabled: false,
    players: matches,
  };
}
