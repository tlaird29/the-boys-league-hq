import {
  TRADE_RULES,
  calculatePackageValue,
  meetsTradeThreshold,
  roundTradeValue,
} from "./trade-engine";

import {
  resolveBltiTradePlayers,
} from "./blti-valuation-fallback";

import type {
  BltiFallbackSelection,
} from "./blti-valuation-fallback";

export type BltiTradeRequest = {
  a: string[];
  b: string[];
};

export const BLTI_TRADE_POLICY = {
  version: "1.0.0",

  maximumGap:
    TRADE_RULES.maximumGap,

  maximumPlayersPerSide:
    TRADE_RULES.maximumPlayersPerSide,

  surplusPlayerDiscount:
    TRADE_RULES.surplusPlayerDiscount,

  officialRulingsEnabled: false,

  verifiedProjectionsAvailable: false,

  historicalCalibrationVerified: false,
} as const;

export function evaluateExperimentalBltiTrade(
  selection: BltiFallbackSelection,

  trade: BltiTradeRequest
) {
  const issues: string[] = [];

  const a = trade.a.map(
    id => id.trim()
  );

  const b = trade.b.map(
    id => id.trim()
  );

  const requested = [
    ...a,
    ...b,
  ];

  if (
    a.length < 1 ||
    b.length < 1 ||
    a.length >
      BLTI_TRADE_POLICY.maximumPlayersPerSide ||
    b.length >
      BLTI_TRADE_POLICY.maximumPlayersPerSide
  ) {
    issues.push(
      "Each team must send one to three players."
    );
  }

  if (
    requested.some(id => !id) ||
    new Set(requested).size !==
      requested.length
  ) {
    issues.push(
      "Invalid or duplicate player identities."
    );
  }

  const coverage =
    resolveBltiTradePlayers(
      selection,
      requested
    );

  if (
    !coverage.experimentalEvaluationAvailable
  ) {
    issues.push(
      "Fresh and complete player valuations are required."
    );
  }

  if (
    issues.length > 0 ||
    !coverage.complete
  ) {
    return {
      status: "unavailable" as const,

      assessment: null,

      players: [],

      missingPlayerIds:
        coverage.missingPlayerIds,

      issues: [
        ...new Set([
          ...issues,
          ...coverage.issues,
        ]),
      ],

      officialRuling: null,

      officialRulingsEnabled: false,

      rosterAnalysisAvailable: false,
    };
  }

  const index = new Map(
    coverage.players.map(
      player => [
        player.nflversePlayerId!,
        player,
      ] as const
    )
  );

  function value(id: string) {
    const player = index.get(id);

    if (
      !player ||
      player.experimentalValue === null ||
      !Number.isFinite(
        player.experimentalValue
      ) ||
      player.experimentalValue < 0 ||
      player.experimentalValue > 100
    ) {
      throw new Error(
        "Missing or invalid player valuation."
      );
    }

    return player.experimentalValue;
  }

  const packageA =
    calculatePackageValue(
      a.map(value),
      b.length
    );

  const packageB =
    calculatePackageValue(
      b.map(value),
      a.length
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

  const withinThreshold =
    meetsTradeThreshold(gap);

  return {
    status: "experimental" as const,

    assessment: {
      rawA: packageA.raw,

      rawB: packageB.raw,

      adjustedA: packageA.adjusted,

      adjustedB: packageB.adjusted,

      packageDiscountA:
        packageA.discount,

      packageDiscountB:
        packageB.discount,

      signedGap,

      gap,

      maximumGap:
        BLTI_TRADE_POLICY.maximumGap,

      withinThreshold,

      thresholdResult:
        withinThreshold
          ? "within-experimental-threshold"
          : "outside-experimental-threshold",

      higherValueSide:
        signedGap > 0
          ? "A"
          : signedGap < 0
            ? "B"
            : "equal",

      lineupCorrection: null,

      goodFaithRecommendation:
        "manual-review-required",

      calculatedAt:
        coverage.snapshotCalculatedAt,

      marketRetrievedAt:
        coverage.marketRetrievedAt,

      confidence:
        coverage.confidence,
    },

    players:
      coverage.players.map(player => ({
        id: player.nflversePlayerId!,

        name: player.playerName,

        position: player.position,

        team: player.team,

        value: player.experimentalValue!,

        identityConfidence:
          player.identityConfidence,
      })),

    missingPlayerIds: [],

    issues: [
      ...coverage.issues,

      "The 25-point threshold is applied experimentally.",

      "Historical trade calibration remains unverified.",

      "Verified future projections are unavailable.",

      "Roster impact and Good Faith require manual review.",

      "This assessment is not an official approval or veto.",
    ],

    officialRuling: null,

    officialRulingsEnabled: false,

    rosterAnalysisAvailable: false,
  };
}