import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

import type {
  FantasyCalcMarketDataset,
} from "./fantasycalc-market-source";

import type {
  StatsGuyMarketDataset,
} from "./stats-guy-market-source";

import type {
  AutoDraftersDataset,
} from "./autodrafters-market-source";

import {
  buildBltiAvailabilityEvidence,
} from "./blti-availability-evidence";

import {
  calculateBltiInjuryAdjustment,
  type BltiInjuryContext,
} from "./blti-injury-valuation";

export const BLTI_SUPPLEMENTAL_POLICY = {
  minimumSources: 2,
  maximumGrade: 99.9,
  kickerMaximumGrade: 15,
  defenseMaximumGrade: 20,
  officialRulingsEnabled: false,
} as const;

export function buildSupplementalBltiValuations(
  input: {
    catalog: readonly StandalonePlayer[];
    fantasyCalc: FantasyCalcMarketDataset;
    statsGuy: StatsGuyMarketDataset;
    autoDrafters: AutoDraftersDataset;
    injuryContext: BltiInjuryContext;
  }
) {
  const availability = new Map(
    buildBltiAvailabilityEvidence(
      input.catalog
    ).map(row => [row.id, row])
  );

  const firstMaximum = Math.max(
    0,
    ...input.fantasyCalc.players.map(
      row => row.marketValue
    )
  );

  const secondMaximum = Math.max(
    0,
    ...input.statsGuy.players.map(
      row => row.marketValue
    )
  );

  function normalize(
    value: number,
    maximum: number
  ) {
    return (
      Number.isFinite(value) &&
      value >= 0 &&
      Number.isFinite(maximum) &&
      maximum > 0
    )
      ? Math.min(
          100,
          value / maximum * 100
        )
      : null;
  }

  const players = input.catalog
    .filter(player =>
      player.team !== null &&
      (
        player.active ||
        ["IR", "OUT", "PUP"].includes(
          (player.injuryStatus ?? "")
            .trim()
            .toUpperCase()
        )
      )
    )
    .map(player => {
      const first =
        input.fantasyCalc.players.filter(
          row =>
            row.sleeperId === player.id &&
            row.position === player.position
        );

      const second =
        input.statsGuy.players.filter(
          row =>
            row.id === player.id &&
            row.position === player.position
        );

      const third =
        input.autoDrafters.players.filter(
          row =>
            row.position === player.position &&
            (
              row.sleeperId === player.id ||
              (
                !row.sleeperId &&
                player.gsisId !== null &&
                row.id === player.gsisId
              )
            )
        );

      const values = [
        first.length === 1
          ? normalize(
              first[0].marketValue,
              firstMaximum
            )
          : null,

        second.length === 1
          ? normalize(
              second[0].marketValue,
              secondMaximum
            )
          : null,

        third.length === 1 &&
        Number.isFinite(third[0].adValue) &&
        third[0].adValue >= 0 &&
        third[0].adValue <= 100
          ? third[0].adValue
          : null,
      ].filter(
        (value): value is number =>
          value !== null
      );

      const status =
        availability.get(player.id);

      const injury =
        calculateBltiInjuryAdjustment(
          {
            id: player.id,
            injuryStatus:
              player.injuryStatus,
            availability:
              status?.availability ??
              "unknown",
          },
          input.injuryContext
        );

      const sorted =
        [...values].sort((a, b) => a - b);

      const middle =
        Math.floor(sorted.length / 2);

      const median =
        sorted.length === 0
          ? null
          : sorted.length % 2 === 0
            ? (
                sorted[middle - 1] +
                sorted[middle]
              ) / 2
            : sorted[middle];

      const maximum =
        player.position === "K"
          ? BLTI_SUPPLEMENTAL_POLICY
              .kickerMaximumGrade
          : player.position === "DEF"
            ? BLTI_SUPPLEMENTAL_POLICY
                .defenseMaximumGrade
            : BLTI_SUPPLEMENTAL_POLICY
                .maximumGrade;

      let grade: number | null = null;

      let valuationReason =
        "Insufficient supplemental evidence.";

      if (
        injury.timelineVerified &&
        injury.multiplier === 0
      ) {
        grade = 0;
        valuationReason = injury.reason;
      } else if (
        median !== null &&
        values.length >=
          BLTI_SUPPLEMENTAL_POLICY
            .minimumSources &&
        injury.multiplier === 1
      ) {
        grade =
          Math.round(
            Math.min(maximum, median) * 10
          ) / 10;

        valuationReason =
          "External market consensus; limited performance history.";
      } else if (
        injury.multiplier !== 1
      ) {
        valuationReason =
          injury.multiplier === null
            ? injury.reason
            : "Injury-neutral performance baseline unavailable.";
      }

      return {
        id: player.id,
        name: player.name,
        position: player.position,
        team: player.team,

        grade,

        performanceGrade: null,

        positionalRank: null,

        positionalPoolSize: 0,

        pointsAboveReplacement: null,

        dominancePremium: null,

        estimatedPointsPerGame: null,

        actualPointsPerGame: null,

        marketEvidence: median,

        modelEvidence: null,

        externalSourceCount:
          values.length,

        availability:
          status?.availability ??
          "unknown",

        injuryStatus:
          player.injuryStatus,

        injuryMultiplier:
          injury.multiplier,

        injuryTimelineVerified:
          injury.timelineVerified,

        expectedWeeksMissed:
          injury.expectedWeeksMissed,

        valuationReason,

        confidence:
          grade === null
            ? "unavailable"
            : "experimental",

        evidenceConfidence:
          grade === null
            ? "unavailable"
            : grade === 0 &&
                injury.timelineVerified
              ? "confirmed-unavailable"
              : "market-only",

        valuationMethod:
          "supplemental-market",

        overallRank: null,

        officialRulingsEnabled: false,
      };
    });

  return {
    players,

    playerCount:
      players.length,

    valuedPlayerCount:
      players.filter(
        player => player.grade !== null
      ).length,

    officialRulingsEnabled: false,
  };
}