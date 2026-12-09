
export type SeasonRecordRow = {
  managerName: string;
  season: number;
  wins: number;
  losses: number;
  ties: number;
  winPercentage: number | null;
  pointsFor: number;
  pointsPerGame: number | null;
};

export type SeasonRankingMetric =
  | "wins"
  | "winPercentage"
  | "pointsFor"
  | "pointsPerGame";

export function rankAt(
  values: readonly number[],
  index: number
) {
  return values.findIndex(
    value => value === values[index]
  ) + 1;
}

export function formatRecordNumber(
  value: number | null | undefined,
  decimals = 0
) {
  if (
    value == null ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function rankSeasonRecords(
  rows: readonly SeasonRecordRow[],
  metric: SeasonRankingMetric,
  limit = 25
) {
  return rows
    .filter(row => {
      const value = row[metric];

      return (
        value != null &&
        Number.isFinite(value)
      );
    })
    .sort(
      (a, b) =>
        (b[metric] ?? 0) -
        (a[metric] ?? 0) ||
        a.season - b.season ||
        a.managerName.localeCompare(
          b.managerName
        )
    )
    .slice(0, limit);
}

export function seasonRankingValue(
  row: SeasonRecordRow,
  metric: SeasonRankingMetric
) {
  return row[metric] ?? 0;
}

export function formatWinPercentage(
  value: number | null
) {
  return value == null
    ? "—"
    : `${formatRecordNumber(value, 2)}%`;
}
