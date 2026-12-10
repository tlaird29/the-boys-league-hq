import {
  evaluateWebsiteTrade,
  type WebsiteTradePlayer,
} from "./blti-website-trade";

export type HistoricalCalibrationTrade = {
  id: string;
  season: number;
  tradedAt: string;
  calculatedAt: string;
  players: readonly WebsiteTradePlayer[];
  a: readonly string[];
  b: readonly string[];
  commissionerDecision:
    "approved" | "vetoed";
};

export function evaluateHistoricalCalibration(
  trades: readonly HistoricalCalibrationTrade[]
) {
  const seen = new Set<string>();

  const results = [];

  let excluded = 0;

  for (const trade of trades) {
    const tradedAt =
      Date.parse(trade.tradedAt);

    const calculatedAt =
      Date.parse(trade.calculatedAt);

    if (
      !trade.id ||
      seen.has(trade.id) ||
      !Number.isInteger(trade.season) ||
      trade.season < 2020 ||
      !Number.isFinite(tradedAt) ||
      !Number.isFinite(calculatedAt) ||
      calculatedAt > tradedAt ||
      ![
        "approved",
        "vetoed",
      ].includes(
        trade.commissionerDecision
      )
    ) {
      excluded++;
      continue;
    }

    seen.add(trade.id);

    const evaluation =
      evaluateWebsiteTrade(
        trade.players,
        trade.a,
        trade.b,
        trade.calculatedAt,
        tradedAt
      );

    if (
      evaluation.status !== "calculated" ||
      !evaluation.assessment
    ) {
      excluded++;
      continue;
    }

    const predictedDecision =
      evaluation.assessment.withinThreshold
        ? "approved"
        : "vetoed";

    results.push({
      id: trade.id,

      season: trade.season,

      gap: evaluation.assessment.gap,

      predictedDecision,

      historicalDecision:
        trade.commissionerDecision,

      matched:
        predictedDecision ===
        trade.commissionerDecision,
    });
  }

  const matches =
    results.filter(
      result => result.matched
    ).length;

  const seasons = [
    ...new Set(
      results.map(
        result => result.season
      )
    ),
  ].sort((a, b) => a - b);

  return {
    submittedTrades: trades.length,

    evaluatedTrades: results.length,

    excludedTrades: excluded,

    matchingDecisions: matches,

    conflictingDecisions:
      results.length - matches,

    agreementPercent:
      results.length > 0
        ? Math.round(
            matches /
            results.length *
            1000
          ) / 10
        : null,

    seasons,

    approvedTradeCount:
      results.filter(
        result =>
          result.historicalDecision ===
          "approved"
      ).length,

    vetoedTradeCount:
      results.filter(
        result =>
          result.historicalDecision ===
          "vetoed"
      ).length,

    results,

    historicalCalibrationVerified: false,

    historicalSourceVerified: false,

    officialRulingsEnabled: false,
  };
}