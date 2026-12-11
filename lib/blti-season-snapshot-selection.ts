import {
  verifyBltiSeasonSnapshot,
} from "./blti-annual-season-policy";

export type BltiSeasonSnapshot = {
  season: number;
  throughWeek: number;
  calculatedAt: string;
};

export function selectCurrentBltiSnapshot<
  T extends BltiSeasonSnapshot
>(
  snapshots: readonly T[],
  now = new Date()
): T | null {
  const eligible = snapshots.filter(
    snapshot =>
      verifyBltiSeasonSnapshot(
        snapshot,
        now
      ).valid
  );

  eligible.sort(
    (a, b) =>
      b.throughWeek - a.throughWeek ||
      Date.parse(b.calculatedAt) -
        Date.parse(a.calculatedAt)
  );

  return eligible[0] ?? null;
}
