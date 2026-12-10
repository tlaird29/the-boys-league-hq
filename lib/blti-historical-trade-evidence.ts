
import type {
  StandaloneTradeAsset,
} from "./blti-standalone-package";

export type HistoricalTradeAsset =
  StandaloneTradeAsset & {
    season: number;
    valuationAt: string;
    identityVerified: boolean;
    valuationSourceVerified: boolean;
    valuationReference: string;
  };

export type HistoricalTradeEvidence = {
  id: string;
  season: number;
  proposedAt: string;
  sideA: readonly HistoricalTradeAsset[];
  sideB: readonly HistoricalTradeAsset[];
  decision: "approved" | "vetoed";
  decisionReference: string;
  decisionVerified: boolean;
  commissionerDecisionVerified: boolean;
  sourceAuthorized: boolean;
  retentionAuthorized: boolean;
  synthetic: boolean;
};

export function validateHistoricalTradeEvidence(
  trade: HistoricalTradeEvidence,
  allowSynthetic = false
) {
  const issues: string[] = [];

  const proposedAt =
    Date.parse(trade.proposedAt);

  if (
    !trade.id.trim() ||
    !Number.isInteger(trade.season) ||
    trade.season < 2020 ||
    trade.season > 2100 ||
    !Number.isFinite(proposedAt)
  ) {
    issues.push("Invalid trade identity.");
  }

  if (
    trade.synthetic &&
    !allowSynthetic
  ) {
    issues.push(
      "Synthetic trade cannot be used as historical evidence."
    );
  }

  if (
    !trade.sourceAuthorized ||
    !trade.retentionAuthorized
  ) {
    issues.push(
      "Historical trade data is not authorized."
    );
  }

  if (
    !trade.decisionVerified ||
    !trade.commissionerDecisionVerified ||
    !trade.decisionReference.trim() ||
    !["approved", "vetoed"].includes(
      trade.decision
    )
  ) {
    issues.push(
      "Historical decision is unverified."
    );
  }

  if (
    trade.sideA.length < 1 ||
    trade.sideB.length < 1 ||
    trade.sideA.length > 3 ||
    trade.sideB.length > 3
  ) {
    issues.push(
      "Invalid historical trade package."
    );
  }

  const players = [
    ...trade.sideA,
    ...trade.sideB,
  ];

  if (
    new Set(
      players.map(player => player.id)
    ).size !== players.length
  ) {
    issues.push(
      "Duplicate player in historical trade."
    );
  }

  for (const player of players) {
    const valuationAt =
      Date.parse(player.valuationAt);

    if (
      !player.id.trim() ||
      !player.name.trim() ||
      !player.identityVerified ||
      !player.valuationSourceVerified ||
      !player.valuationReference.trim() ||
      player.season !== trade.season ||
      !Number.isFinite(player.grade) ||
      player.grade < 0 ||
      player.grade > 100 ||
      !Number.isFinite(valuationAt)
    ) {
      issues.push(
        `Invalid player evidence: ${player.id}`
      );

      continue;
    }

    if (valuationAt > proposedAt) {
      issues.push(
        `Post-trade valuation rejected: ${player.id}`
      );
    }

    if (
      proposedAt - valuationAt >
      7 * 86400000
    ) {
      issues.push(
        `Stale historical valuation: ${player.id}`
      );
    }
  }

  return {
    valid: issues.length === 0,
    issues: [...new Set(issues)],
    synthetic: trade.synthetic,
    historicalEvidenceVerified:
      issues.length === 0 &&
      !trade.synthetic,
  };
}

export function prepareHistoricalTradeDataset(
  trades: readonly HistoricalTradeEvidence[],
  targetSeason: number,
  allowSynthetic = false
) {
  if (
    !Number.isInteger(targetSeason) ||
    targetSeason < 2023 ||
    targetSeason > 2100
  ) {
    throw new Error(
      "Invalid calibration season."
    );
  }

  const seasons = [
    targetSeason - 3,
    targetSeason - 2,
    targetSeason - 1,
  ];

  const accepted:
    HistoricalTradeEvidence[] = [];

  const rejected: {
    id: string;
    issues: string[];
  }[] = [];

  const counts = new Map<string, number>();

  for (const trade of trades) {
    counts.set(
      trade.id,
      (counts.get(trade.id) ?? 0) + 1
    );
  }

  for (const trade of trades) {
    const result =
      validateHistoricalTradeEvidence(
        trade,
        allowSynthetic
      );

    const issues = [...result.issues];

    if (!seasons.includes(trade.season)) {
      issues.push(
        "Trade outside three-season calibration window."
      );
    }

    if ((counts.get(trade.id) ?? 0) > 1) {
      issues.push("Duplicate trade identity.");
    }

    if (issues.length) {
      rejected.push({
        id: trade.id,
        issues,
      });
    } else {
      accepted.push(trade);
    }
  }

  accepted.sort(
    (a, b) =>
      Date.parse(a.proposedAt) -
      Date.parse(b.proposedAt) ||
      a.id.localeCompare(b.id)
  );

  return {
    targetSeason,
    seasons,
    accepted,
    rejected,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    historicalEvidenceVerified:
      accepted.length > 0 &&
      rejected.length === 0 &&
      accepted.every(trade => !trade.synthetic),
  };
}
