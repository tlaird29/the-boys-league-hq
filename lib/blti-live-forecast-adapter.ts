import type {
  BltiForecastInput,
} from "./blti-performance-forecast";

export function buildLiveForecastInputs(
  players: readonly unknown[]
): BltiForecastInput[] {
  const results: BltiForecastInput[] = [];
  const seen = new Set<string>();

  for (const entry of players) {
    if (
      !entry ||
      typeof entry !== "object"
    ) continue;

    const row =
      entry as Record<string, unknown>;

    if (
      typeof row.id !== "string" ||
      !row.id.trim() ||
      typeof row.seasonAverage !== "number" ||
      !Number.isFinite(row.seasonAverage) ||
      typeof row.recordedGames !== "number" ||
      !Number.isInteger(row.recordedGames) ||
      row.recordedGames < 3
    ) continue;

    if (seen.has(row.id)) {
      throw new Error(
        "Duplicate forecast identity."
      );
    }

    seen.add(row.id);

    const recentAvailable =
      typeof row.recent3Average === "number" &&
      Number.isFinite(row.recent3Average);

    results.push({
      playerId: row.id,
      seasonAverage: row.seasonAverage,
      recentAverage:
        recentAvailable
          ? row.recent3Average as number
          : null,
      recordedGames: row.recordedGames,
      recentRecordedGames:
        recentAvailable ? 3 : 0,
    });
  }

  return results;
}