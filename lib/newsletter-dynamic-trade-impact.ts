
export type TradeImpactFactor =
  | "expectations"
  | "starting-lineup"
  | "matchup-impact"
  | "positional-value"
  | "roster-improvement"
  | "injury"
  | "long-term-performance"
  | "playoff-impact"
  | "championship-impact"
  | "immediate-impact"
  | "revenge-matchup";

export type VerifiedTradeImpactSignal = {
  factor: TradeImpactFactor;
  managerId: string;
  description: string;
  significance: number;
  verified: boolean;
  recordId: string;
  revision: number;
  season: number;
  week: number;
};

export type DynamicTradeImpactInput = {
  managerA: string;
  managerB: string;
  season: number;
  completedWeek: number;
  evaluatedThroughWeek: number;
  pointsReceivedByA: number;
  pointsReceivedByB: number;
  playersReceivedByA: number;
  playersReceivedByB: number;
  signals?: readonly VerifiedTradeImpactSignal[];
};

export type DynamicTradeImpactResult = {
  significance: number;
  verifiedSignals: VerifiedTradeImpactSignal[];
  relativeScoringDifference: number;
  scoringOnly: boolean;
};

export const DYNAMIC_TRADE_IMPACT_POLICY =
  Object.freeze({
    fixedPointDifferenceRequired: false,
    mandatoryWaitingPeriod: false,
    automaticTradeWinner: false,
    forceNewsletterReference: false,
    maximumSignals: 3,
  });

const FACTOR_WEIGHTS:
  Record<TradeImpactFactor, number> = {
    expectations: 0.85,
    "starting-lineup": 0.95,
    "matchup-impact": 1,
    "positional-value": 0.8,
    "roster-improvement": 0.85,
    injury: 0.9,
    "long-term-performance": 0.85,
    "playoff-impact": 1,
    "championship-impact": 1,
    "immediate-impact": 0.95,
    "revenge-matchup": 0.75,
  };

function clamp(
  value: number,
  minimum: number,
  maximum: number
): number {

  return Math.min(
    maximum,
    Math.max(minimum, value)
  );
}

export function evaluateDynamicTradeImpact(
  input: DynamicTradeImpactInput
): DynamicTradeImpactResult {

  const empty: DynamicTradeImpactResult = {
    significance: 0,
    verifiedSignals: [],
    relativeScoringDifference: 0,
    scoringOnly: true,
  };

  if (
    !Number.isFinite(input.pointsReceivedByA) ||
    !Number.isFinite(input.pointsReceivedByB) ||
    !Number.isInteger(input.playersReceivedByA) ||
    !Number.isInteger(input.playersReceivedByB) ||
    input.playersReceivedByA < 1 ||
    input.playersReceivedByB < 1 ||
    input.managerA === input.managerB ||
    !Number.isInteger(input.completedWeek) ||
    !Number.isInteger(input.evaluatedThroughWeek) ||
    input.completedWeek < 1 ||
    input.evaluatedThroughWeek <
      input.completedWeek ||
    input.evaluatedThroughWeek > 18
  ) {
    return empty;
  }

  const difference =
    Math.abs(
      input.pointsReceivedByA -
      input.pointsReceivedByB
    );

  const totalMagnitude =
    Math.abs(input.pointsReceivedByA) +
    Math.abs(input.pointsReceivedByB);

  const relativeScoringDifference =
    totalMagnitude > 0
      ? difference / totalMagnitude
      : 0;

  const completedWeeks =
    Math.max(
      1,
      input.evaluatedThroughWeek -
        input.completedWeek
    );

  const packageBalance =
    Math.min(
      input.playersReceivedByA,
      input.playersReceivedByB
    ) /
    Math.max(
      input.playersReceivedByA,
      input.playersReceivedByB
    );

  const sampleConfidence =
    completedWeeks /
    (completedWeeks + 1);

  const scoringMagnitude =
    totalMagnitude /
    (totalMagnitude + 20);

  const scoringSignificance =
    relativeScoringDifference *
    scoringMagnitude *
    sampleConfidence *
    (0.65 + packageBalance * 0.35) *
    85;

  const signals =
    (input.signals ?? []).filter(signal =>
      signal.verified === true &&
      Object.prototype.hasOwnProperty.call(
        FACTOR_WEIGHTS,
        signal.factor
      ) &&
      (
        signal.managerId === input.managerA ||
        signal.managerId === input.managerB
      ) &&
      signal.season === input.season &&
      Number.isInteger(signal.week) &&
      signal.week >= input.completedWeek &&
      signal.week <= input.evaluatedThroughWeek &&
      Number.isFinite(signal.significance) &&
      signal.significance > 0 &&
      signal.significance <= 100 &&
      typeof signal.description === "string" &&
      signal.description.trim().length > 0 &&
      signal.description.length <= 220 &&
      typeof signal.recordId === "string" &&
      signal.recordId.trim().length > 0 &&
      Number.isSafeInteger(signal.revision) &&
      signal.revision > 0
    );

  const ranked = [...signals].sort(
    (a, b) =>
      b.significance *
        FACTOR_WEIGHTS[b.factor] -
      a.significance *
        FACTOR_WEIGHTS[a.factor] ||
      a.recordId.localeCompare(b.recordId)
  );

  const selected:
    VerifiedTradeImpactSignal[] = [];

  const usedFactors = new Set<string>();
  const usedRecords = new Set<string>();

  for (const signal of ranked) {

    if (
      usedFactors.has(signal.factor) ||
      usedRecords.has(signal.recordId)
    ) {
      continue;
    }

    selected.push(signal);

    usedFactors.add(signal.factor);
    usedRecords.add(signal.recordId);

    if (
      selected.length >=
        DYNAMIC_TRADE_IMPACT_POLICY.maximumSignals
    ) {
      break;
    }
  }

  const strongestSignal =
    selected.length > 0
      ? selected[0].significance *
        FACTOR_WEIGHTS[selected[0].factor]
      : 0;

  const corroboration =
    selected.slice(1).reduce(
      (total, signal) =>
        total +
        signal.significance *
          FACTOR_WEIGHTS[signal.factor] *
          0.1,
      0
    );

  const significance =
    clamp(
      Math.max(
        scoringSignificance,
        strongestSignal
      ) + corroboration,
      0,
      100
    );

  return {
    significance:
      Number(significance.toFixed(2)),
    verifiedSignals: selected,
    relativeScoringDifference:
      Number(
        relativeScoringDifference.toFixed(4)
      ),
    scoringOnly: selected.length === 0,
  };
}
