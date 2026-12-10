
import {
  evaluateStandalonePackage,
  BLTI_PACKAGE_POLICY,
  type BltiPackageSettings,
} from "./blti-standalone-package";

import {
  prepareHistoricalTradeDataset,
  type HistoricalTradeEvidence,
} from "./blti-historical-trade-evidence";

export const BLTI_CALIBRATION_POLICY = {
  minimumTrainingTrades: 30,
  minimumValidationTrades: 15,
  minimumApprovedPerPartition: 5,
  minimumVetoedPerPartition: 5,
  maximumTradeGap: 25,
  automaticProductionActivation: false,
} as const;

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

export function scoreTradeCalibration(
  trades: readonly HistoricalTradeEvidence[],
  settings: BltiPackageSettings
) {
  let approvedCorrect = 0;
  let vetoedCorrect = 0;
  let falseApproval = 0;
  let falseVeto = 0;
  let unavailable = 0;

  const results = trades.map(trade => {
    const evaluation =
      evaluateStandalonePackage(
        trade.sideA,
        trade.sideB,
        settings
      );

    const predicted =
      evaluation.assessment
        ? evaluation.assessment.withinThreshold
          ? "approved" as const
          : "vetoed" as const
        : null;

    if (predicted === null) {
      unavailable++;
    } else if (
      trade.decision === "approved" &&
      predicted === "approved"
    ) {
      approvedCorrect++;
    } else if (
      trade.decision === "vetoed" &&
      predicted === "vetoed"
    ) {
      vetoedCorrect++;
    } else if (predicted === "approved") {
      falseApproval++;
    } else {
      falseVeto++;
    }

    return {
      id: trade.id,
      season: trade.season,
      actualDecision: trade.decision,
      predictedDecision: predicted,
      gap:
        evaluation.assessment?.gap ?? null,
      correct:
        predicted === trade.decision,
    };
  });

  const approvedCount =
    trades.filter(
      trade => trade.decision === "approved"
    ).length;

  const vetoedCount =
    trades.length - approvedCount;

  const approvalRecall =
    approvedCount
      ? approvedCorrect / approvedCount
      : null;

  const vetoRecall =
    vetoedCount
      ? vetoedCorrect / vetoedCount
      : null;

  const balancedAccuracy =
    approvalRecall === null ||
    vetoRecall === null
      ? null
      : round(
          (approvalRecall + vetoRecall) / 2
        );

  return {
    totalTrades: trades.length,
    approvedCount,
    vetoedCount,
    approvedCorrect,
    vetoedCorrect,
    falseApproval,
    falseVeto,
    unavailable,
    accuracy:
      trades.length
        ? round(
            (approvedCorrect + vetoedCorrect) /
            trades.length
          )
        : null,
    approvalRecall:
      approvalRecall === null
        ? null
        : round(approvalRecall),
    vetoRecall:
      vetoRecall === null
        ? null
        : round(vetoRecall),
    balancedAccuracy,
    results,
  };
}

export function buildCalibrationCandidates():
  BltiPackageSettings[] {
  const candidates: BltiPackageSettings[] = [];

  for (const second of [
    0.20, 0.25, 0.30, 0.35,
    0.40, 0.45, 0.50,
  ]) {
    for (const third of [
      0.35, 0.40, 0.45, 0.50,
      0.55, 0.60, 0.65,
    ]) {
      if (third >= second) {
        candidates.push({
          secondSurplusDiscount: second,
          thirdSurplusDiscount: third,
        });
      }
    }
  }

  return candidates;
}

export function calibrateHistoricalTrades(
  trades: readonly HistoricalTradeEvidence[],
  targetSeason: number,
  allowSynthetic = false
) {
  const dataset =
    prepareHistoricalTradeDataset(
      trades,
      targetSeason,
      allowSynthetic
    );

  const validationSeason =
    targetSeason - 1;

  const training =
    dataset.accepted.filter(
      trade => trade.season < validationSeason
    );

  const validation =
    dataset.accepted.filter(
      trade => trade.season === validationSeason
    );

  const baselineTraining =
    scoreTradeCalibration(
      training,
      BLTI_PACKAGE_POLICY
    );

  const baselineValidation =
    scoreTradeCalibration(
      validation,
      BLTI_PACKAGE_POLICY
    );

  const blockers: string[] = [];

  if (dataset.rejectedCount > 0) {
    blockers.push(
      "Rejected historical evidence requires review."
    );
  }

  if (
    training.length <
    BLTI_CALIBRATION_POLICY.minimumTrainingTrades
  ) {
    blockers.push(
      "Insufficient training trades."
    );
  }

  if (
    validation.length <
    BLTI_CALIBRATION_POLICY.minimumValidationTrades
  ) {
    blockers.push(
      "Insufficient validation trades."
    );
  }

  for (const partition of [
    baselineTraining,
    baselineValidation,
  ]) {
    if (
      partition.approvedCount <
        BLTI_CALIBRATION_POLICY
          .minimumApprovedPerPartition ||
      partition.vetoedCount <
        BLTI_CALIBRATION_POLICY
          .minimumVetoedPerPartition
    ) {
      blockers.push(
        "Insufficient approved or vetoed examples."
      );
    }
  }

  if (
    new Set(
      training.map(trade => trade.season)
    ).size !== 2
  ) {
    blockers.push(
      "Both training seasons must be represented."
    );
  }

  const candidates =
    blockers.length === 0
      ? buildCalibrationCandidates()
          .map(settings => ({
            settings,
            training:
              scoreTradeCalibration(
                training,
                settings
              ),
          }))
          .sort((a, b) => {
            const accuracyDifference =
              (b.training.balancedAccuracy ?? -1) -
              (a.training.balancedAccuracy ?? -1);

            if (accuracyDifference !== 0) {
              return accuracyDifference;
            }

            const falseApprovalDifference =
              a.training.falseApproval -
              b.training.falseApproval;

            if (falseApprovalDifference !== 0) {
              return falseApprovalDifference;
            }

            const distance = (
              settings: BltiPackageSettings
            ) =>
              Math.abs(
                settings.secondSurplusDiscount -
                BLTI_PACKAGE_POLICY
                  .secondSurplusDiscount
              ) +
              Math.abs(
                settings.thirdSurplusDiscount -
                BLTI_PACKAGE_POLICY
                  .thirdSurplusDiscount
              );

            return (
              distance(a.settings) -
              distance(b.settings)
            );
          })
      : [];

  const selected =
    candidates[0] ?? null;

  const selectedValidation =
    selected
      ? scoreTradeCalibration(
          validation,
          selected.settings
        )
      : null;

  const validationPassed =
    selectedValidation !== null &&
    selectedValidation.unavailable === 0 &&
    (
      selectedValidation.balancedAccuracy ?? 0
    ) >= 0.70 &&
    (
      selectedValidation.balancedAccuracy ?? 0
    ) >= (
      baselineValidation.balancedAccuracy ?? 0
    ) &&
    selectedValidation.falseApproval <=
      baselineValidation.falseApproval;

  const historicalCalibrationVerified =
    dataset.historicalEvidenceVerified &&
    blockers.length === 0 &&
    validationPassed;

  return {
    targetSeason,
    trainingSeasons: [
      targetSeason - 3,
      targetSeason - 2,
    ],
    validationSeason,
    trainingTradeCount: training.length,
    validationTradeCount: validation.length,
    rejectedTrades: dataset.rejected,
    testedCandidates: candidates.length,
    baselineTraining,
    baselineValidation,
    recommendedSettings:
      selected?.settings ?? null,
    selectedTraining:
      selected?.training ?? null,
    selectedValidation,
    validationPassed,
    blockers: [...new Set(blockers)],
    historicalCalibrationVerified,
    commissionerReviewRequired: true,
    productionSettingsChanged: false,
    officialRulingsEnabled: false,
  };
}
