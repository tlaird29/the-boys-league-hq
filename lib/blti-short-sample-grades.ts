import type { StandalonePlayer } from "./blti-sleeper-player-source";
import { gradeProduction } from "./blti-proprietary-production";
import { BLTI_PERFORMANCE_FALLBACK_POLICY } from "./blti-performance-fallback";
import { LEAGUE_SCORING_SETTINGS } from "./league-scoring-settings";
import { buildBltiAvailabilityEvidence } from "./blti-availability-evidence";

export const BLTI_SHORT_SAMPLE_POLICY = {
  version: "5.0.0-experimental",
  recordedWeeks: 2,
  fullReliabilityWeeks: 8,
  maximumGrade: 15,
  maximumAgeHours: 48,
  officialRulingsEnabled: false,
} as const;

type OffensivePosition = "QB" | "RB" | "WR" | "TE";

function isOffense(value: unknown): value is OffensivePosition {
  return value === "QB" || value === "RB" ||
    value === "WR" || value === "TE";
}

function object(value: unknown): Record<string, unknown> | null {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export function buildBltiShortSampleGrades(input: {
  profiles: readonly unknown[];
  catalog: readonly StandalonePlayer[];
  performanceRetrievedAt: string;
  catalogRetrievedAt: string;
  season: number;
  throughWeek: number;
  championshipWeek: number;
  now?: number;
}) {
  const players: {
    id: string;
    position: OffensivePosition;
    team: string;
    grade: number;
    actualPointsPerGame: number;
    recordedGames: number;
  }[] = [];

  const blocked = (reason: string) => ({
    status: "blocked" as const,
    reason,
    players: [],
    officialRulingsEnabled: false,
  });

  const now = input.now ?? Date.now();

  const fresh = (stamp: string) => {
    const hours = (now - Date.parse(stamp)) / 3600000;

    return Number.isFinite(hours) &&
      hours >= 0 &&
      hours <= BLTI_SHORT_SAMPLE_POLICY.maximumAgeHours;
  };

  if (
    input.season !== LEAGUE_SCORING_SETTINGS.season ||
    !Number.isInteger(input.throughWeek) ||
    input.throughWeek < 2 ||
    !Number.isInteger(input.championshipWeek) ||
    input.championshipWeek > 18 ||
    input.throughWeek >= input.championshipWeek ||
    !fresh(input.performanceRetrievedAt) ||
    !fresh(input.catalogRetrievedAt)
  ) {
    return blocked(
      "Fresh current-season evidence with remaining fantasy weeks required."
    );
  }

  const catalog = new Map(
    input.catalog.map(p => [p.id, p])
  );

  if (catalog.size !== input.catalog.length) {
    return blocked("Duplicate catalog identity.");
  }

  const availability = new Map(
    buildBltiAvailabilityEvidence(input.catalog)
      .map(p => [p.id, p.availability])
  );

  const ids = new Set<string>();
  const gsis = new Set<string>();

  for (const raw of input.profiles) {
    const p = object(raw);

    if (
      !p ||
      typeof p.id !== "string" ||
      !p.id.trim() ||
      typeof p.gsisId !== "string" ||
      !p.gsisId.trim() ||
      ids.has(p.id) ||
      gsis.has(p.gsisId)
    ) {
      return blocked("Invalid or duplicate performance identity.");
    }

    ids.add(p.id);
    gsis.add(p.gsisId);

    const c = catalog.get(p.id);

    if (
      !c ||
      !isOffense(p.position) ||
      p.position !== c.position ||
      p.playerId !== p.id ||
      p.identityVerified !== true ||
      p.active !== true ||
      c.active !== true ||
      c.source !== "sleeper" ||
      !c.team ||
      p.team !== c.team ||
      p.lastRecordedTeam !== c.team ||
      (c.gsisId !== null && c.gsisId !== p.gsisId) ||
      availability.get(c.id) !== "active" ||
      p.season !== input.season ||
      p.throughWeek !== input.throughWeek ||
      p.seasonSettingsConfirmed !== true ||
      p.grade !== null ||
      p.projectionsVerified !== false ||
      p.recordedGames !== BLTI_SHORT_SAMPLE_POLICY.recordedWeeks ||
      p.sampleSizeSufficient !== false ||
      !Array.isArray(p.issues) ||
      p.issues.includes("Player position changed during sample.") ||
      !Array.isArray(p.recordedGameScores) ||
      p.recordedGameScores.length !==
        BLTI_SHORT_SAMPLE_POLICY.recordedWeeks ||
      typeof p.actualPointsPerGame !== "number" ||
      !Number.isFinite(p.actualPointsPerGame) ||
      p.actualPointsPerGame <= 0 ||
      p.seasonAverage !== p.actualPointsPerGame
    ) continue;

    const weeks = new Set<number>();
    let total = 0;

    for (const rawScore of p.recordedGameScores) {
      const score = object(rawScore);

      if (
        !score ||
        typeof score.week !== "number" ||
        !Number.isInteger(score.week) ||
        score.week < 1 ||
        score.week > input.throughWeek ||
        weeks.has(score.week) ||
        typeof score.points !== "number" ||
        !Number.isFinite(score.points) ||
        score.provisional !== true
      ) break;

      weeks.add(score.week);
      total += score.points;
    }

    if (
      weeks.size !== BLTI_SHORT_SAMPLE_POLICY.recordedWeeks ||
      Math.max(...weeks) !== p.latestRecordedWeek ||
      Math.min(...weeks) < input.throughWeek - 2 ||
      Math.max(...weeks) < input.throughWeek - 1 ||
      Math.abs(total / weeks.size - p.actualPointsPerGame) > 0.011
    ) continue;

    const grade = Math.round(Math.min(
      BLTI_SHORT_SAMPLE_POLICY.maximumGrade,
      gradeProduction(p.position, p.actualPointsPerGame) *
        BLTI_PERFORMANCE_FALLBACK_POLICY.evidenceMultiplier *
        BLTI_SHORT_SAMPLE_POLICY.recordedWeeks /
        BLTI_SHORT_SAMPLE_POLICY.fullReliabilityWeeks
    ) * 10) / 10;

    if (grade <= 0) continue;

    players.push({
      id: c.id,
      position: p.position,
      team: c.team,
      grade,
      actualPointsPerGame: p.actualPointsPerGame,
      recordedGames: BLTI_SHORT_SAMPLE_POLICY.recordedWeeks,
    });
  }

  return {
    status: "experimental" as const,
    reason: null,
    players,
    officialRulingsEnabled: false,
  };
}
