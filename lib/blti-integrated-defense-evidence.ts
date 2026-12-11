import {
  loadDefensePlayByPlay,
} from "./blti-defense-play-by-play";

import {
  loadDefenseSchedule,
  verifyDefenseGameCoverage,
} from "./blti-defense-game-coverage";

import {
  loadBltiLiveDefenseEvidence,
} from "./blti-live-defense-evidence";

import {
  calculateFantasyDefenseScoring,
} from "./blti-fantasy-defense-scoring";

import type {
  DefenseScoringPolicy,
} from "./blti-fantasy-defense-scoring";

import {
  normalizeDefenseTeam,
} from "./blti-defense-reconciliation";

export async function loadIntegratedDefenseEvidence(
  season: number,
  throughWeek: number,
  policy: DefenseScoringPolicy
) {
  const [schedule, playByPlay, weekly] =
    await Promise.all([
      loadDefenseSchedule(season, throughWeek),
      loadDefensePlayByPlay(season, throughWeek),
      loadBltiLiveDefenseEvidence(season, throughWeek),
    ]);

  const coverage = verifyDefenseGameCoverage(
    schedule,
    playByPlay.plays,
    season,
    throughWeek
  );

  const scoring = calculateFantasyDefenseScoring(
    schedule,
    playByPlay.plays,
    season,
    throughWeek,
    policy
  );

  const scoringMap = new Map(
    scoring.records.map(record => [
      `${normalizeDefenseTeam(record.team)}:${record.week}`,
      record,
    ])
  );

  const records = weekly.records.map(record => {
    const score = scoringMap.get(
      `${normalizeDefenseTeam(record.team)}:${record.week}`
    );

    return {
      ...record,
      pointsAllowed: score?.pointsAllowed ?? null,
      observedDefensiveTouchdowns:
        score?.defensiveTouchdowns ?? null,
      observedSpecialTeamsTouchdowns:
        score?.specialTeamsTouchdowns ?? null,
      defensiveConversions:
        score?.defensiveConversions ?? null,
      scoringVerified:
        coverage.gameCoverageVerified &&
        coverage.finalScoreReconciliationVerified &&
        score?.verified === true,
    };
  });

  const touchdownDiscrepancies = records.filter(
    record =>
      record.defensiveTouchdowns !==
        record.observedDefensiveTouchdowns ||
      record.specialTeamsTouchdowns !==
        record.observedSpecialTeamsTouchdowns
  );

  const scoringComplete =
    coverage.gameCoverageVerified &&
    coverage.finalScoreReconciliationVerified &&
    scoring.pointsAllowedVerified &&
    touchdownDiscrepancies.length === 0 &&
    records.length === coverage.expectedGameCount * 2 &&
    records.every(record => record.scoringVerified);

  return {
    season,
    throughWeek,
    teamCount: weekly.teamCount,
    recordCount: records.length,
    records,
    coverage,
    scoringIssues: scoring.issues,
    touchdownDiscrepancies,
    pointsAllowedVerified:
      scoring.pointsAllowedVerified,
    scoringComplete,
    status: scoringComplete
      ? "scoring-evidence-complete" as const
      : "blocked" as const,
    retrievedAt: new Date().toISOString(),
    historicalCalibrationVerified: false,
    officialRulingsEnabled: false,
  };
}
