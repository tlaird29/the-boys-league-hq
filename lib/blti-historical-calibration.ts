import {
  TRADE_RULES,
  calculatePackageValue,
  meetsTradeThreshold,
  roundTradeValue,
} from "./trade-engine";

export const BLTI_CALIBRATION_POLICY = {
  version: "1.0-experimental",

  historicalSeasons: 3,

  maximumTradeGap:
    TRADE_RULES.maximumGap,

  maximumPlayersPerSide:
    TRADE_RULES.maximumPlayersPerSide,

  minimumCalibrationTrades: 20,

  minimumValidationTrades: 10,

  minimumExamplesPerDecision: 3,

  maximumSnapshotAgeHours: 168,

  candidateThresholds: [
    15,
    20,
    25,
    30,
    35,
  ],

  officialRulingsEnabled: false,

  automaticThresholdChanges: false,
} as const;

export type HistoricalTradeDecision =
  | "ALLOW"
  | "VETO";

export type HistoricalTradePlayer = {
  playerId: string;

  playerName: string;

  position:
    | "QB"
    | "RB"
    | "WR"
    | "TE";

  value: number;

  observedAt: string;

  availableAt: string;

  formulaVersion: string;

  source: string;

  historicalSnapshot: boolean;

  identityVerified: boolean;

  sourceAccessAuthorized: boolean;

  retentionAuthorized: boolean;

  fictional: boolean;
};

export type HistoricalTradeCase = {
  tradeId: string;

  season: number;

  tradedAt: string;

  teamA: string;

  teamB: string;

  sideA: HistoricalTradePlayer[];

  sideB: HistoricalTradePlayer[];

  commissionerDecision:
    HistoricalTradeDecision | null;

  decisionVerified: boolean;

  decisionEvidence: string | null;

  fictional: boolean;
};

export type HistoricalTradeAssessment = {
  tradeId: string;

  season: number;

  tradedAt: string;

  teamA: string;

  teamB: string;

  rawA: number | null;

  rawB: number | null;

  adjustedA: number | null;

  adjustedB: number | null;

  discountA: number | null;

  discountB: number | null;

  signedGap: number | null;

  gap: number | null;

  predictedDecision:
    HistoricalTradeDecision | null;

  commissionerDecision:
    HistoricalTradeDecision | null;

  decisionAgreement:
    boolean | null;

  eligibleForCalibration: boolean;

  eligibleForSimulation: boolean;

  fictional: boolean;

  issues: string[];

  officialRulingsEnabled: false;
};

function validatePlayer(
  player: HistoricalTradePlayer,

  tradeTime: number,

  fictionalCase: boolean
): string[] {
  const issues: string[] = [];

  const label =
    player.playerName ||
    player.playerId ||
    "Unknown player";

  if (
    !player.playerId.trim() ||
    !player.playerName.trim() ||
    !["QB", "RB", "WR", "TE"]
      .includes(player.position)
  ) {
    issues.push(
      `${label}: invalid player identity.`
    );
  }

  if (
    !Number.isFinite(player.value) ||
    player.value < 0 ||
    player.value > 100
  ) {
    issues.push(
      `${label}: invalid valuation.`
    );
  }

  const observedTime =
    Date.parse(player.observedAt);

  const availableTime =
    Date.parse(player.availableAt);

  if (
    !Number.isFinite(observedTime) ||
    !Number.isFinite(availableTime)
  ) {
    issues.push(
      `${label}: invalid historical timestamp.`
    );
  } else {
    if (
      observedTime > tradeTime ||
      availableTime > tradeTime
    ) {
      issues.push(
        `${label}: future information detected.`
      );
    }

    if (
      availableTime < observedTime
    ) {
      issues.push(
        `${label}: inconsistent availability timestamp.`
      );
    }

    const ageHours =
      (
        tradeTime - observedTime
      ) / 3600000;

    if (
      ageHours >
      BLTI_CALIBRATION_POLICY
        .maximumSnapshotAgeHours
    ) {
      issues.push(
        `${label}: historical valuation is too old.`
      );
    }
  }

  if (
    !player.historicalSnapshot
  ) {
    issues.push(
      `${label}: historical snapshot unavailable.`
    );
  }

  if (
    !player.formulaVersion.trim() ||
    !player.source.trim()
  ) {
    issues.push(
      `${label}: valuation provenance unavailable.`
    );
  }

  if (
    player.fictional !== fictionalCase
  ) {
    issues.push(
      `${label}: fictional and historical evidence cannot be mixed.`
    );
  }

  if (!fictionalCase) {
    if (!player.identityVerified) {
      issues.push(
        `${label}: player identity unverified.`
      );
    }

    if (
      !player.sourceAccessAuthorized
    ) {
      issues.push(
        `${label}: source access unverified.`
      );
    }

    if (
      !player.retentionAuthorized
    ) {
      issues.push(
        `${label}: historical retention unverified.`
      );
    }
  }

  return issues;
}

export function assessHistoricalTrade(
  trade: HistoricalTradeCase
): HistoricalTradeAssessment {
  const issues: string[] = [];

  const tradeTime =
    Date.parse(trade.tradedAt);

  const base: HistoricalTradeAssessment = {
    tradeId:
      trade.tradeId,

    season:
      trade.season,

    tradedAt:
      trade.tradedAt,

    teamA:
      trade.teamA,

    teamB:
      trade.teamB,

    rawA: null,

    rawB: null,

    adjustedA: null,

    adjustedB: null,

    discountA: null,

    discountB: null,

    signedGap: null,

    gap: null,

    predictedDecision: null,

    commissionerDecision:
      trade.commissionerDecision,

    decisionAgreement: null,

    eligibleForCalibration: false,

    eligibleForSimulation: false,

    fictional:
      trade.fictional,

    issues,

    officialRulingsEnabled: false,
  };

  if (
    !trade.tradeId.trim() ||
    !Number.isInteger(trade.season) ||
    trade.season < 2020 ||
    !Number.isFinite(tradeTime) ||
    !trade.teamA.trim() ||
    !trade.teamB.trim() ||
    trade.teamA === trade.teamB
  ) {
    issues.push(
      "Invalid historical trade identity."
    );
  }

  if (
    trade.sideA.length < 1 ||
    trade.sideB.length < 1 ||
    trade.sideA.length >
      BLTI_CALIBRATION_POLICY
        .maximumPlayersPerSide ||
    trade.sideB.length >
      BLTI_CALIBRATION_POLICY
        .maximumPlayersPerSide
  ) {
    issues.push(
      "Unsupported historical trade package size."
    );
  }

  const players = [
    ...trade.sideA,
    ...trade.sideB,
  ];

  const playerIds = players.map(
    player => player.playerId
  );

  if (
    new Set(playerIds).size !==
    playerIds.length
  ) {
    issues.push(
      "Duplicate player in historical trade."
    );
  }

  const formulaVersions = new Set(
    players.map(
      player => player.formulaVersion
    )
  );

  if (formulaVersions.size > 1) {
    issues.push(
      "Historical trade contains incompatible valuation formulas."
    );
  }

  for (const player of players) {
    issues.push(
      ...validatePlayer(
        player,
        tradeTime,
        trade.fictional
      )
    );
  }

  if (issues.length > 0) {
    return base;
  }

  const packageA =
    calculatePackageValue(
      trade.sideA.map(
        player => player.value
      ),

      trade.sideB.length
    );

  const packageB =
    calculatePackageValue(
      trade.sideB.map(
        player => player.value
      ),

      trade.sideA.length
    );

  const signedGap =
    roundTradeValue(
      packageA.adjusted -
      packageB.adjusted
    );

  const gap =
    roundTradeValue(
      Math.abs(signedGap)
    );

  const predictedDecision:
    HistoricalTradeDecision =
      meetsTradeThreshold(gap)
        ? "ALLOW"
        : "VETO";

  const validDecision =
    trade.commissionerDecision === "ALLOW" ||
    trade.commissionerDecision === "VETO";

  const verifiedDecision =
    validDecision &&
    trade.decisionVerified &&
    Boolean(
      trade.decisionEvidence?.trim()
    );

  if (!verifiedDecision) {
    issues.push(
      "Independent commissioner decision evidence is unavailable."
    );
  }

  if (trade.fictional) {
    issues.push(
      "Fictional example cannot establish historical accuracy."
    );
  }

  const eligibleForCalibration =
    !trade.fictional &&
    verifiedDecision;

  const eligibleForSimulation =
    trade.fictional &&
    verifiedDecision;

  return {
    ...base,

    rawA:
      packageA.raw,

    rawB:
      packageB.raw,

    adjustedA:
      packageA.adjusted,

    adjustedB:
      packageB.adjusted,

    discountA:
      packageA.discount,

    discountB:
      packageB.discount,

    signedGap,

    gap,

    predictedDecision,

    decisionAgreement:
      verifiedDecision
        ? predictedDecision ===
          trade.commissionerDecision
        : null,

    eligibleForCalibration,

    eligibleForSimulation,
  };
}

export function calculateCalibrationMetrics(
  assessments:
    readonly HistoricalTradeAssessment[],

  threshold =
    BLTI_CALIBRATION_POLICY
      .maximumTradeGap as number,

  simulation = false
) {
  if (
    !Number.isFinite(threshold) ||
    threshold < 0
  ) {
    throw new Error(
      "Invalid calibration threshold."
    );
  }

  const eligible =
    assessments.filter(
      assessment =>
        (
          simulation
            ? assessment.eligibleForSimulation
            : assessment.eligibleForCalibration
        ) &&
        assessment.gap !== null
    );

  let correctlyAllowed = 0;

  let correctlyVetoed = 0;

  let incorrectlyAllowed = 0;

  let incorrectlyVetoed = 0;

  for (const assessment of eligible) {
    const predicted =
      (assessment.gap as number) <=
        threshold
        ? "ALLOW"
        : "VETO";

    const expected =
      assessment.commissionerDecision;

    if (
      predicted === "ALLOW" &&
      expected === "ALLOW"
    ) {
      correctlyAllowed++;
    }

    if (
      predicted === "VETO" &&
      expected === "VETO"
    ) {
      correctlyVetoed++;
    }

    if (
      predicted === "ALLOW" &&
      expected === "VETO"
    ) {
      incorrectlyAllowed++;
    }

    if (
      predicted === "VETO" &&
      expected === "ALLOW"
    ) {
      incorrectlyVetoed++;
    }
  }

  const total =
    eligible.length;

  const expectedAllows =
    correctlyAllowed +
    incorrectlyVetoed;

  const expectedVetoes =
    correctlyVetoed +
    incorrectlyAllowed;

  const allowAccuracy =
    expectedAllows > 0
      ? roundTradeValue(
          correctlyAllowed /
          expectedAllows * 100
        )
      : null;

  const vetoAccuracy =
    expectedVetoes > 0
      ? roundTradeValue(
          correctlyVetoed /
          expectedVetoes * 100
        )
      : null;

  const balancedAccuracy =
    allowAccuracy !== null &&
    vetoAccuracy !== null
      ? roundTradeValue(
          (
            allowAccuracy +
            vetoAccuracy
          ) / 2
        )
      : null;

  return {
    threshold,

    totalTrades: total,

    correctlyAllowed,

    correctlyVetoed,

    incorrectlyAllowed,

    incorrectlyVetoed,

    expectedAllows,

    expectedVetoes,

    accuracy:
      total > 0
        ? roundTradeValue(
            (
              correctlyAllowed +
              correctlyVetoed
            ) / total * 100
          )
        : null,

    allowAccuracy,

    vetoAccuracy,

    balancedAccuracy,

    simulation,

    officialRulingsEnabled: false,
  };
}

export function buildHistoricalCalibrationReport(
  trades: readonly HistoricalTradeCase[],

  referenceSeason: number
) {
  if (
    !Number.isInteger(referenceSeason) ||
    referenceSeason < 2023
  ) {
    throw new Error(
      "Invalid calibration reference season."
    );
  }

  const earliestSeason =
    referenceSeason -
    BLTI_CALIBRATION_POLICY
      .historicalSeasons;

  const latestSeason =
    referenceSeason - 1;

  const seen = new Set<string>();

  for (const trade of trades) {
    if (seen.has(trade.tradeId)) {
      throw new Error(
        `Duplicate historical trade: ${trade.tradeId}`
      );
    }

    seen.add(trade.tradeId);
  }

  const included = trades.filter(
    trade =>
      trade.season >= earliestSeason &&
      trade.season <= latestSeason
  );

  const assessments =
    included.map(
      assessHistoricalTrade
    );

  const calibrationTrades =
    assessments.filter(
      assessment =>
        assessment.eligibleForCalibration &&
        assessment.season < latestSeason
    );

  const validationTrades =
    assessments.filter(
      assessment =>
        assessment.eligibleForCalibration &&
        assessment.season === latestSeason
    );

  const calibrationMetrics =
    calculateCalibrationMetrics(
      calibrationTrades
    );

  const validationMetrics =
    calculateCalibrationMetrics(
      validationTrades
    );

  const sufficientCalibration =
    calibrationTrades.length >=
      BLTI_CALIBRATION_POLICY
        .minimumCalibrationTrades &&
    calibrationMetrics.expectedAllows >=
      BLTI_CALIBRATION_POLICY
        .minimumExamplesPerDecision &&
    calibrationMetrics.expectedVetoes >=
      BLTI_CALIBRATION_POLICY
        .minimumExamplesPerDecision;

  const sufficientValidation =
    validationTrades.length >=
      BLTI_CALIBRATION_POLICY
        .minimumValidationTrades &&
    validationMetrics.expectedAllows >=
      BLTI_CALIBRATION_POLICY
        .minimumExamplesPerDecision &&
    validationMetrics.expectedVetoes >=
      BLTI_CALIBRATION_POLICY
        .minimumExamplesPerDecision;

  const thresholdComparison =
    BLTI_CALIBRATION_POLICY
      .candidateThresholds
      .map(
        threshold =>
          calculateCalibrationMetrics(
            calibrationTrades,
            threshold
          )
      );

  const rankedThresholds =
    [...thresholdComparison]
      .filter(
        result =>
          result.balancedAccuracy !== null
      )
      .sort(
        (a, b) =>
          (
            (b.balancedAccuracy ?? 0) -
            (a.balancedAccuracy ?? 0)
          ) ||
          (
            Math.abs(
              a.threshold -
              TRADE_RULES.maximumGap
            ) -
            Math.abs(
              b.threshold -
              TRADE_RULES.maximumGap
            )
          )
      );

  const candidateThreshold =
    sufficientCalibration
      ? rankedThresholds[0]
          ?.threshold ?? null
      : null;

  const candidateValidationMetrics =
    candidateThreshold !== null
      ? calculateCalibrationMetrics(
          validationTrades,
          candidateThreshold
        )
      : null;

  const simulationMetrics =
    calculateCalibrationMetrics(
      assessments,
      TRADE_RULES.maximumGap,
      true
    );

  const issues: string[] = [];

  if (!sufficientCalibration) {
    issues.push(
      "Insufficient verified historical calibration trades."
    );
  }

  if (!sufficientValidation) {
    issues.push(
      "Insufficient independent historical validation trades."
    );
  }

  issues.push(
    "Historical commissioner decisions are comparison labels, not proof of objective trade fairness."
  );

  issues.push(
    "Package-only calibration excludes historical lineup adjustments and roster context."
  );

  issues.push(
    "Formula weights and official threshold changes require separate review."
  );

  return {
    version:
      BLTI_CALIBRATION_POLICY.version,

    referenceSeason,

    earliestSeason,

    latestSeason,

    submittedTrades:
      trades.length,

    includedTrades:
      included.length,

    excludedSeasonTrades:
      trades.length - included.length,

    calibrationTrades:
      calibrationTrades.length,

    validationTrades:
      validationTrades.length,

    fictionalTrades:
      assessments.filter(
        assessment => assessment.fictional
      ).length,

    eligibleHistoricalTrades:
      calibrationTrades.length +
      validationTrades.length,

    sufficientCalibration,

    sufficientValidation,

    calibrationMetrics,

    validationMetrics,

    simulationMetrics,

    thresholdComparison,

    candidateThreshold,

    candidateValidationMetrics,

    officialThreshold:
      TRADE_RULES.maximumGap,

    thresholdUnchanged: true,

    historicalCalibrationVerified: false,

    readyForCommissionerReview:
      sufficientCalibration &&
      sufficientValidation,

    automaticThresholdChanges: false,

    officialRulingsEnabled: false,

    databaseWrites: 0,

    assessments,

    issues,
  };
}

export type HistoricalCalibrationReport =
  ReturnType<
    typeof buildHistoricalCalibrationReport
  >;