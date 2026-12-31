
import {
  buildProprietaryCatalog,
  type ProprietaryCatalogPlayer,
} from "./blti-proprietary-catalog";

import type {
  ExperimentalBltiCatalog,
} from "./blti-experimental-grades";

import type {
  buildExpandedValuationEvidence,
} from "./blti-expanded-valuation-evidence";

import type {
  ProprietarySeasonPhase,
} from "./blti-proprietary-policy";

type ExpandedEvidence = ReturnType<
  typeof buildExpandedValuationEvidence
>;

export function resolveBltiSeasonPhase(
  week: number
): ProprietarySeasonPhase {
  if (week <= 0) return "preseason";
  if (week <= 4) return "early-season";
  if (week <= 10) return "midseason";
  if (week <= 14) return "late-season";
  return "playoffs";
}

export function applyLiveProprietaryGrades(
  input: {
    primary: ExperimentalBltiCatalog;
    evidence: ExpandedEvidence;
    season: number;
    throughWeek: number;
    championshipWeek: number;
    now?: number;
  }
): ExperimentalBltiCatalog {
  const now = input.now ?? Date.now();

  const observedAt =
    input.primary.calculatedAt;

  const phase =
    resolveBltiSeasonPhase(
      input.throughWeek
    );

  const remainingWeeks = Math.max(
    0,
    input.championshipWeek -
      input.throughWeek
  );

  const evidenceIndex = new Map(
    input.evidence.players.map(
      player => [player.id, player]
    )
  );

  const candidates:
    ProprietaryCatalogPlayer[] = [];

  for (const player of input.primary.players) {
    const evidence =
      evidenceIndex.get(player.id);

    if (
      !evidence ||
      !evidence.identityVerified ||
      !player.team ||
      player.estimatedPointsPerGame === null ||
      !Number.isFinite(
        player.estimatedPointsPerGame
      ) ||
      player.injuryMultiplier === null ||
      !Number.isFinite(
        player.injuryMultiplier
      ) ||
      player.injuryMultiplier < 0 ||
      player.injuryMultiplier > 1
    ) {
      continue;
    }

    candidates.push({
      id: player.id,
      name: player.name,
      position: player.position,
      season: input.season,
      phase,
      observedAt,

      identityVerified:
        evidence.identityVerified,

      currentSeasonEligible:
        evidence.catalogActive ||
        player.injuryMultiplier < 1,

      marketGrade:
        evidence.preliminaryMarketEvidence,

      independentMarketSources:
        evidence.marketSourceCount,

      generationalEvidenceVerified:
        false,

      production: {
        position: player.position,

        actualPointsPerGame:
          player.actualPointsPerGame,

        projectedPointsPerGame:
          Math.max(
            0,
            player.estimatedPointsPerGame
          ),

        gamesPlayed:
          player.recordedGames ?? 0,

        remainingTeamGames:
          remainingWeeks,

        expectedAvailableGames:
          remainingWeeks *
          player.injuryMultiplier,

        workloadGrade: null,

        projectionIncludesAvailability:
          false,
      },
    });
  }

  const proprietary = candidates.length
    ? buildProprietaryCatalog({
        season: input.season,
        players: candidates,
        now,
      })
    : null;

  const index = new Map(
    (proprietary?.players ?? []).map(
      player => [player.id, player]
    )
  );

  const updated = input.primary.players.map(
    player => {
      if (
        player.grade === 0 &&
        player.injuryMultiplier === 0 &&
        player.injuryTimelineVerified
      ) {
        return player;
      }

      const result = index.get(player.id);

      if (
        !result ||
        result.grade === null
      ) {
        return {
          ...player,
          grade: null,
          performanceGrade: null,
          valuationMethod: "unavailable",
          valuationReason:
            player.injuryMultiplier === null
              ? player.valuationReason
              : result?.reason ??
                (player.grade === null
                  ? player.valuationReason
                  : "Insufficient proprietary valuation evidence."),
          confidence: "unavailable",
          evidenceConfidence: "unavailable",
        };
      }

      return {
        ...player,

        grade: result.grade,

        performanceGrade:
          result.components?.weightedGrade ??
          null,

        positionalRank:
          result.positionalRank,

        positionalPoolSize:
          result.positionalPoolSize,

        pointsAboveReplacement:
          result.pointsAboveReplacement,

        dominancePremium:
          result.dominancePremium,

        valuationMethod:
          "proprietary-current-season",

        valuationReason:
          result.components?.marketVerified
            ? "Current-season performance and verified market coverage. Official rulings remain disabled."
            : result.components?.marketEvidenceUsed
              ? "Current-season performance with confidence-adjusted provisional market evidence."
              : "Current-season performance and positional valuation without usable market evidence.",

        confidence: "experimental",

        evidenceConfidence:
          result.components?.marketVerified
            ? "multiple-sources"
            : result.components?.marketEvidenceUsed
              ? "limited"
              : "performance-only",

        officialRulingsEnabled: false,
      };
    }
  );

  updated.sort(
    (a, b) =>
      (b.grade ?? -1) -
        (a.grade ?? -1) ||
      a.name.localeCompare(b.name)
  );

  const players = updated.map(player => ({
    ...player,

    overallRank:
      player.grade === null
        ? null
        : updated.findIndex(
            row => row.grade === player.grade
          ) + 1,
  }));

  const valued = players.filter(
    player => player.grade !== null
  );

  const unresolvedReasons:
    Record<string, number> = {};

  for (const player of players) {
    if (player.grade !== null) continue;

    const reason = player.valuationReason;

    unresolvedReasons[reason] =
      (unresolvedReasons[reason] ?? 0) + 1;
  }

  return {
    ...input.primary,

    calculatedAt:
      new Date(now).toISOString(),

    players,

    playerCount: players.length,

    valuedPlayerCount: valued.length,

    unresolvedPlayerCount:
      players.length - valued.length,

    zeroValuePlayerCount:
      valued.filter(
        player => player.grade === 0
      ).length,

    positiveValuePlayerCount:
      valued.filter(
        player => (player.grade ?? 0) > 0
      ).length,

    limitedEvidencePlayerCount:
      valued.filter(
        player =>
          player.evidenceConfidence ===
            "limited" ||
          player.evidenceConfidence ===
            "performance-only"
      ).length,

    performanceOnlyValuedPlayerCount:
      valued.filter(
        player =>
          player.evidenceConfidence ===
          "performance-only"
      ).length,

    injuryAdjustedPlayerCount:
      valued.filter(
        player =>
          player.injuryMultiplier !== null &&
          player.injuryMultiplier < 1
      ).length,

    unresolvedInjuryPlayerCount:
      players.filter(
        player =>
          player.injuryMultiplier === null
      ).length,

    sourceCoverage:
      [0, 1, 2, 3].map(sourceCount => ({
        sourceCount,

        total: players.filter(
          player =>
            player.externalSourceCount ===
            sourceCount
        ).length,

        valued: valued.filter(
          player =>
            player.externalSourceCount ===
            sourceCount
        ).length,
      })),

    unresolvedReasons,

    historicalCalibrationVerified: false,

    projectionsVerified: false,

    officialRulingsEnabled: false,
  };
}
