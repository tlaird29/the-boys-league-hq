
import type {
  ExperimentalBltiCatalog,
} from "./blti-experimental-grades";

import type {
  buildSupplementalBltiValuations,
} from "./blti-supplemental-valuations";

import type {
  buildBltiLiveKickerGrades,
} from "./blti-live-kicker-grades";

import type { buildBltiProvisionalDefenseGrades } from "./blti-provisional-defense-grades";

import type { buildBltiShortSampleGrades } from "./blti-short-sample-grades";

type ShortSampleCatalog =
  ReturnType<typeof buildBltiShortSampleGrades>;

type DefenseCatalog =
  ReturnType<typeof buildBltiProvisionalDefenseGrades>;

type SupplementalCatalog =
  ReturnType<typeof buildSupplementalBltiValuations>;

type KickerCatalog =
  ReturnType<typeof buildBltiLiveKickerGrades>;

export const BLTI_COMBINED_VALUATION_POLICY = {
  fixedOffensiveCaps: false,
  maximumExperimentalGrade: 99.9,
  eliteKickerMaximum: 15,
  otherKickerMaximum: 3,
  eliteDefenseMaximum: 20,
  otherDefenseMaximum: 8,
  supplementalEvidenceProvisional: true,
  officialRulingsEnabled: false,
} as const;

export function combineBltiValuations(
  primary: ExperimentalBltiCatalog,
  supplemental: SupplementalCatalog,
  kickers?: KickerCatalog,
  defenses?: DefenseCatalog,
  shortSamples?: ShortSampleCatalog
) {
  type PrimaryPlayer =
    ExperimentalBltiCatalog["players"][number];

  type SupplementalPlayer =
    SupplementalCatalog["players"][number];

  type CombinedPlayer =
    | PrimaryPlayer
    | SupplementalPlayer;

  const index =
    new Map<string, CombinedPlayer>();

  for (const player of primary.players) {
    if (index.has(player.id)) {
      throw new Error(
        "Duplicate primary player identity."
      );
    }

    index.set(player.id, player);
  }

  let supplementalAddedCount = 0;
  let supplementalResolvedCount = 0;

  const supplementalIds =
    new Set<string>();

  for (const player of supplemental.players) {
    if (supplementalIds.has(player.id)) {
      throw new Error(
        "Duplicate supplemental player identity."
      );
    }

    supplementalIds.add(player.id);

    const existing = index.get(player.id);

    if (!existing) {
      index.set(player.id, player);

      if (player.grade !== null) {
        supplementalAddedCount++;
      }

      continue;
    }

    if (existing.position !== player.position) {
      throw new Error(
        "Conflicting supplemental identity."
      );
    }

    if (
      existing.grade === null &&
      player.grade !== null &&
      Number.isFinite(player.grade) &&
      player.grade >= 0 &&
      player.grade <= 100 &&
      existing.team === player.team &&
      existing.availability === player.availability &&
      existing.injuryMultiplier !== null &&
      Number.isFinite(existing.injuryMultiplier) &&
      existing.injuryMultiplier >= 0 &&
      existing.injuryMultiplier <= 1 &&
      existing.injuryMultiplier === player.injuryMultiplier &&
      existing.injuryTimelineVerified === player.injuryTimelineVerified &&
      (existing.injuryMultiplier > 0 ||
        (existing.injuryTimelineVerified === true && player.grade === 0))
    ) {
      index.set(player.id, player);
      supplementalResolvedCount++;
    }
  }

  const kickerIndex = new Map(
    (
      kickers?.status === "experimental"
        ? kickers.players
        : []
    ).map(player => [player.id, player])
  );

  let kickerResolvedCount = 0;
  let defenseProvisionalResolvedCount = 0;
  let shortSampleResolvedCount = 0;

  const shortIndex = new Map(
    (shortSamples?.status === "experimental"
      ? shortSamples.players
      : []
    ).map(row => [row.id, row])
  );

  const defenseIndex = new Map(
    (defenses?.status === "experimental" ? defenses.players : [])
      .map(row => [row.id, row])
  );

  const merged = [...index.values()].map(
    player => {
      const short = shortIndex.get(player.id);

      if (
        short &&
        player.position === short.position &&
        player.team === short.team &&
        player.grade === null &&
        player.estimatedPointsPerGame === null &&
        player.actualPointsPerGame === short.actualPointsPerGame &&
        player.injuryMultiplier === 1 &&
        player.availability === "active"
      ) {
        shortSampleResolvedCount++;

        return {
          ...player,
          grade: short.grade,
          performanceGrade: short.grade,
          recordedGames: short.recordedGames,
          valuationMethod: "short-sample-performance",
          valuationReason:
            "Provisional two-week recorded performance; no forecast or verified market consensus.",
          confidence: "experimental",
          evidenceConfidence: "performance-only",
          officialRulingsEnabled: false,
        };
      }

      const defense = defenseIndex.get(player.id);

      if (
        defense &&
        player.position === "DEF" &&
        player.team === defense.team &&
        player.grade === null &&
        player.injuryMultiplier !== null &&
        Number.isFinite(player.injuryMultiplier) &&
        player.injuryMultiplier > 0 &&
        player.injuryMultiplier <= 1
      ) {
        defenseProvisionalResolvedCount++;

        return {
          ...player,
          grade: Math.round(
            defense.grade * player.injuryMultiplier * 10
          ) / 10,
          performanceGrade: defense.grade,
          positionalRank: defense.positionalRank,
          positionalPoolSize: defense.positionalPoolSize,
          recordedGames: defense.recordedGames,
          partialEventPointsPerGame:
            defense.partialEventPointsPerGame,
          valuationMethod: "provisional-defense-events",
          valuationReason:
            "Partial D/ST event performance; full scoring and projections unverified.",
          confidence: "experimental",
          evidenceConfidence: "performance-only",
          officialRulingsEnabled: false,
        };
      }

      const kicker = kickerIndex.get(player.id);

      if (
        !kicker ||
        player.position !== "K" ||
        player.injuryMultiplier === null ||
        player.injuryMultiplier === 0
      ) {
        return player;
      }

      if (player.grade === null) {
        kickerResolvedCount++;
      }

      return {
        ...player,

        grade: Math.round(
          kicker.grade *
          player.injuryMultiplier *
          10
        ) / 10,

        performanceGrade: kicker.grade,

        positionalRank:
          kicker.positionalRank,

        positionalPoolSize:
          kicker.positionalPoolSize,

        pointsAboveReplacement:
          kicker.pointsAboveReplacement,

        actualPointsPerGame:
          kicker.actualPointsPerGame,

        estimatedPointsPerGame:
          kicker.estimatedPointsPerGame,

        recordedGames:
          kicker.recordedGames,

        valuationReason:
          "Experimental league-specific kicker performance.",

        valuationMethod:
          "special-teams-performance",

        confidence: "experimental",

        evidenceConfidence:
          "performance-only",

        officialRulingsEnabled: false,
      };
    }
  );

  const eliteKickers = new Set(
    [...kickerIndex.values()]
      .filter(player =>
        player.positionalRank <= 3
      )
      .map(player => player.id)
  );

  const eliteDefenses = new Set(
    merged
      .filter(player =>
        player.position === "DEF" &&
        player.grade !== null &&
        player.grade > 0
      )
      .sort((a, b) =>
        (b.grade ?? 0) -
        (a.grade ?? 0) ||
        a.id.localeCompare(b.id)
      )
      .slice(0, 3)
      .map(player => player.id)
  );

  const normalized = merged.map(player => {
    if (player.grade === null) {
      return player;
    }

    if (
      !Number.isFinite(player.grade) ||
      player.grade < 0 ||
      player.grade > 100 ||
      player.injuryMultiplier === null ||
      !Number.isFinite(player.injuryMultiplier) ||
      player.injuryMultiplier < 0 ||
      player.injuryMultiplier > 1
    ) {
      return {
        ...player,
        grade: null,
        valuationReason:
          "Invalid or incomplete valuation evidence.",
        confidence: "unavailable",
        evidenceConfidence: "unavailable",
      };
    }

    let maximum: number =
      BLTI_COMBINED_VALUATION_POLICY
        .maximumExperimentalGrade;

    if (player.position === "K") {
      maximum =
        eliteKickers.has(player.id)
          ? BLTI_COMBINED_VALUATION_POLICY
              .eliteKickerMaximum
          : BLTI_COMBINED_VALUATION_POLICY
              .otherKickerMaximum;
    }

    if (player.position === "DEF") {
      maximum =
        eliteDefenses.has(player.id)
          ? BLTI_COMBINED_VALUATION_POLICY
              .eliteDefenseMaximum
          : BLTI_COMBINED_VALUATION_POLICY
              .otherDefenseMaximum;
    }

    const grade =
      player.injuryMultiplier === 0
        ? 0
        : Math.round(
            Math.min(
              maximum,
              player.grade
            ) * 10
          ) / 10;

    return {
      ...player,
      grade,
      officialRulingsEnabled: false,
    };
  });

  const sorted = normalized.sort(
    (a, b) =>
      (b.grade ?? -1) -
      (a.grade ?? -1) ||
      a.name.localeCompare(b.name)
  );

  const players = sorted.map(player => ({
    ...player,

    overallRank:
      player.grade === null
        ? null
        : sorted.findIndex(
            row => row.grade === player.grade
          ) + 1,
  }));

  const valuedPlayerCount =
    players.filter(
      player => player.grade !== null
    ).length;

  const unresolvedReasons =
    new Map<string, number>();

  for (const player of players) {
    if (player.grade !== null) continue;

    const reason = player.valuationReason;

    unresolvedReasons.set(
      reason,
      (unresolvedReasons.get(reason) ?? 0) + 1
    );
  }

  return {
    ...primary,

    players,

    playerCount: players.length,

    valuedPlayerCount,

    unresolvedPlayerCount:
      players.length - valuedPlayerCount,

    zeroValuePlayerCount:
      players.filter(
        player => player.grade === 0
      ).length,

    positiveValuePlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.grade > 0
      ).length,

    limitedEvidencePlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          [
            "limited",
            "market-only",
            "performance-only",
          ].includes(
            player.evidenceConfidence
          )
      ).length,

    injuryAdjustedPlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.injuryMultiplier !== null &&
          player.injuryMultiplier < 1
      ).length,

    unresolvedInjuryPlayerCount:
      players.filter(
        player =>
          player.injuryMultiplier === null
      ).length,

    supplementalAddedCount,

    supplementalResolvedCount,

    kickerResolvedCount,
    defenseProvisionalResolvedCount,
    shortSampleResolvedCount,

    marketOnlyValuedPlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.evidenceConfidence ===
            "market-only"
      ).length,

    performanceOnlyValuedPlayerCount:
      players.filter(
        player =>
          player.grade !== null &&
          player.evidenceConfidence ===
            "performance-only"
      ).length,

    sourceCoverage:
      [0, 1, 2, 3].map(sourceCount => ({
        sourceCount,

        total: players.filter(
          player =>
            player.externalSourceCount ===
            sourceCount
        ).length,

        valued: players.filter(
          player =>
            player.externalSourceCount ===
              sourceCount &&
            player.grade !== null
        ).length,
      })),

    unresolvedReasons:
      [...unresolvedReasons.entries()]
        .map(([reason, count]) => ({
          reason,
          count,
        }))
        .sort((a, b) => b.count - a.count),

    positionCoverage:
      ["QB", "RB", "WR", "TE", "DEF", "K"]
        .map(position => ({
          position,

          total: players.filter(
            player =>
              player.position === position
          ).length,

          valued: players.filter(
            player =>
              player.position === position &&
              player.grade !== null
          ).length,
        })),

    fixedOffensiveCaps: false,

    supplementalEvidenceProvisional: true,

    historicalCalibrationVerified: false,

    projectionsVerified: false,

    officialRulingsEnabled: false,
  };
}
