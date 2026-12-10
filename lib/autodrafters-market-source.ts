export const AUTODRAFTERS_URL =
  "https://www.autodrafters.com/api/v2/rankings/redraft?scoring=ppr&qb=1qb&limit=300";

export type AutoDraftersPlayer = {
  id: string;
  sleeperId: string | null;
  name: string;
  position: "QB" | "RB" | "WR" | "TE";
  adValue: number;
};

export async function fetchAutoDraftersValues() {
  const response = await fetch(
    AUTODRAFTERS_URL,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
      headers: {
        Accept: "application/json",
      },
    }
  );

  if (!response.ok) {
    throw new Error(
      `AutoDrafters HTTP ${response.status}`
    );
  }

  const payload = await response.json();

  const meta = payload.meta;

  if (
    !meta ||
    meta.stale !== false ||
    !Array.isArray(payload.data)
  ) {
    throw new Error(
      "Invalid or stale AutoDrafters dataset."
    );
  }

  const ageHours =
    (Date.now() -
      Date.parse(meta.inputsAsOf)) /
    3600000;

  if (
    !Number.isFinite(ageHours) ||
    ageHours < 0 ||
    ageHours > 36
  ) {
    throw new Error(
      "AutoDrafters freshness check failed."
    );
  }

  if (payload.links?.next) {
    throw new Error(
      "Additional ranking pages required."
    );
  }

  const players: AutoDraftersPlayer[] = [];
  const seen = new Set<string>();

  for (const row of payload.data) {
    if (
      typeof row.id !== "string" ||
      typeof row.name !== "string" ||
      !["QB", "RB", "WR", "TE"].includes(
        row.position
      ) ||
      typeof row.adValue !== "number" ||
      !Number.isFinite(row.adValue) ||
      row.adValue <= 0 ||
      row.adValue > 100
    ) {
      continue;
    }

    if (seen.has(row.id)) {
      throw new Error(
        "Duplicate AutoDrafters identity."
      );
    }

    seen.add(row.id);

    players.push({
      id: row.id,
      sleeperId:
        typeof row.sleeperId === "string"
          ? row.sleeperId
          : null,
      name: row.name,
      position: row.position,
      adValue: row.adValue,
    });
  }

  if (players.length < 50) {
    throw new Error(
      "Insufficient AutoDrafters coverage."
    );
  }

  return {
    source: "autodrafters" as const,
    sourceUrl: AUTODRAFTERS_URL,
    attribution: "AutoDrafters",
    attributionUrl:
      "https://www.autodrafters.com",
    retrievedAt: new Date().toISOString(),
    inputsAsOf: meta.inputsAsOf as string,
    modelVersion: meta.modelVersion,
    playerCount: players.length,
    players,
    baselineLeagueSize: 12,
    leagueSizeCompatibilityVerified: false,
    passingTouchdownCompatibilityVerified: false,
    evidenceType: "model-valuation" as const,
    officialRulingsEnabled: false,
  };
}

export type AutoDraftersDataset =
  Awaited<
    ReturnType<typeof fetchAutoDraftersValues>
  >;