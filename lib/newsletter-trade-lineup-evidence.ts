
import type {
  VerifiedTradeImpactSignal,
} from "./newsletter-dynamic-trade-impact";

export type TradePlayerLineupEvidence = {
  id: string;
  tradeId: string;
  managerId: string;
  playerId: string;
  playerName: string;
  season: number;
  week: number;
  acquiredBeforeGame: boolean;
  started: boolean;
  actualPoints: number;
  projectedPoints?: number;
  positionalBaseline?: number;
  teamScore: number;
  opponentScore: number;
  final: boolean;
  verified: boolean;
  revision: number;
};

export function buildTradeLineupImpactSignals(
  tradeId: string,
  evidence:
    readonly TradePlayerLineupEvidence[]
): VerifiedTradeImpactSignal[] {

  const signals:
    VerifiedTradeImpactSignal[] = [];

  const counts = new Map<string, number>();

  for (const entry of evidence) {

    const key =
      `${entry.tradeId}:${entry.managerId}:` +
      `${entry.playerId}:${entry.season}:` +
      `${entry.week}`;

    counts.set(
      key,
      (counts.get(key) ?? 0) + 1
    );
  }

  for (const entry of evidence) {

    const key =
      `${entry.tradeId}:${entry.managerId}:` +
      `${entry.playerId}:${entry.season}:` +
      `${entry.week}`;

    if (
      entry.tradeId !== tradeId ||
      counts.get(key) !== 1 ||
      !entry.id.trim() ||
      !entry.playerId.trim() ||
      !entry.playerName.trim() ||
      entry.playerName.length > 100 ||
      !entry.managerId.trim() ||
      !Number.isInteger(entry.season) ||
      entry.season < 2020 ||
      !Number.isInteger(entry.week) ||
      entry.week < 1 ||
      entry.week > 18 ||
      entry.acquiredBeforeGame !== true ||
      entry.started !== true ||
      entry.final !== true ||
      entry.verified !== true ||
      !Number.isFinite(entry.actualPoints) ||
      !Number.isFinite(entry.teamScore) ||
      !Number.isFinite(entry.opponentScore) ||
      !Number.isSafeInteger(entry.revision) ||
      entry.revision < 1
    ) {
      continue;
    }

    const base = {
      managerId: entry.managerId,
      verified: true,
      revision: entry.revision,
      season: entry.season,
      week: entry.week,
    };

    const actual =
      Number(entry.actualPoints.toFixed(2));

    const margin =
      entry.teamScore -
      entry.opponentScore;

    if (
      margin > 0 &&
      entry.actualPoints > margin
    ) {

      signals.push({
        ...base,
        factor: "matchup-impact",
        recordId: `${entry.id}:matchup`,
        significance:
          Math.min(
            100,
            70 +
            30 *
            (
              1 -
              margin / entry.actualPoints
            )
          ),
        description:
          `${entry.playerName} contributed ` +
          `${actual} starting-lineup points in ` +
          `Week ${entry.week}, exceeding the ` +
          `winning margin of ` +
          `${Number(margin.toFixed(2))} points.`,
      });
    }

    if (
      typeof entry.projectedPoints === "number" &&
      Number.isFinite(entry.projectedPoints) &&
      entry.projectedPoints > 0
    ) {

      const difference =
        entry.actualPoints -
        entry.projectedPoints;

      const relativeDifference =
        Math.abs(difference) /
        (
          Math.abs(entry.projectedPoints) + 5
        );

      const significance =
        Math.min(
          100,
          relativeDifference * 75
        );

      if (difference !== 0) {

        signals.push({
          ...base,
          factor: "expectations",
          recordId: `${entry.id}:projection`,
          significance,
          description:
            `${entry.playerName} scored ` +
            `${actual} points against a ` +
            `${Number(
              entry.projectedPoints.toFixed(2)
            )}-point projection in ` +
            `Week ${entry.week}.`,
        });
      }
    }

    if (
      typeof entry.positionalBaseline === "number" &&
      Number.isFinite(entry.positionalBaseline) &&
      entry.positionalBaseline > 0
    ) {

      const difference =
        entry.actualPoints -
        entry.positionalBaseline;

      const relativeDifference =
        Math.abs(difference) /
        (
          Math.abs(entry.positionalBaseline) + 5
        );

      if (difference !== 0) {

        signals.push({
          ...base,
          factor: "positional-value",
          recordId: `${entry.id}:position`,
          significance:
            Math.min(
              100,
              relativeDifference * 70
            ),
          description:
            `${entry.playerName} scored ` +
            `${actual} points compared with ` +
            `the supplied positional baseline of ` +
            `${Number(
              entry.positionalBaseline.toFixed(2)
            )} points in Week ${entry.week}.`,
        });
      }
    }
  }

  return signals;
}
