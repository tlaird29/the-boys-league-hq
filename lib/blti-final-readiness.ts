import { validateBltiValuationSnapshot } from "./blti-valuation-snapshot-validation";
import {
  determineBltiValuationSeason,
  verifyBltiSeasonSnapshot,
} from "./blti-annual-season-policy";
import { auditBltiDefenseScoring } from "./blti-defense-scoring-audit";
import { getBltiProviderReadiness } from "./blti-provider-registry";

export const BLTI_FINAL_INTEGRATION_VERSION = "6.0.0-experimental";

export function checkBltiRefreshWindow(
  season: number,
  throughWeek: number,
  championshipWeek: number,
  now = new Date()
) {
  if (season !== determineBltiValuationSeason(now)) {
    return { ready: false as const, reason: "No completed regular-season week." };
  }
  if (!Number.isInteger(throughWeek) || throughWeek < 1 ||
      throughWeek > 18 || !Number.isInteger(championshipWeek) ||
      championshipWeek < 1 || championshipWeek > 18) {
    return { ready: false as const, reason: "Invalid fantasy season period." };
  }
  if (throughWeek >= championshipWeek) {
    return { ready: false as const, reason: "Provisional fantasy season completed." };
  }
  return { ready: true as const, reason: null };
}

type FinalAuditInput = {
  playerCount: number;
  valuedPlayerCount: number;
  season: number;
  throughWeek: number;
  calculatedAt: string;
  players: readonly {
    position: string;
    grade: number | null;
    injuryMultiplier: number | null;
    valuationReason: string;
  }[];
  marketQualification: {
    qualifiedProviderCount: number;
    qualifiedThreeSourceMatches: number;
    providers: readonly { provider: string; status: string }[];
  };
  defenseEvidence: Parameters<typeof auditBltiDefenseScoring>[0];
  kickerEvidence: { status: string; eligiblePlayers: number; identityCoveragePercent: number };
  automaticInjuryTimelineSourceVerified: boolean;
  fantasyChampionshipWeekVerified: boolean;
};

export function buildBltiFinalReadiness(
  input: FinalAuditInput,
  now = Date.now()
) {
  const validation = validateBltiValuationSnapshot(input, now);
  const season = verifyBltiSeasonSnapshot(input, new Date(now));
  const valued = input.players.filter(p => p.grade !== null);
  const invalidAvailabilityCount = valued.filter(p =>
    p.injuryMultiplier === null ||
    !Number.isFinite(p.injuryMultiplier) ||
    p.injuryMultiplier < 0 || p.injuryMultiplier > 1 ||
    (p.injuryMultiplier === 0 && p.grade !== 0)
  ).length;
  const snapshotValid =
    validation.valid && !validation.stale && season.valid &&
    invalidAvailabilityCount === 0;

  const positionCoverage = ["QB", "RB", "WR", "TE", "K", "DEF"].map(position => {
    const pool = input.players.filter(p => p.position === position);
    const graded = pool.filter(p => p.grade !== null).length;
    return { position, total: pool.length, graded, ungraded: pool.length - graded };
  });

  const unresolvedReasons = new Map<string, number>();
  for (const p of input.players) {
    if (p.grade === null) {
      const reason = p.valuationReason || "Evidence unavailable.";
      unresolvedReasons.set(reason, (unresolvedReasons.get(reason) ?? 0) + 1);
    }
  }

  const defense = auditBltiDefenseScoring(input.defenseEvidence);
  const providerReadiness = getBltiProviderReadiness();
  const officialActivationBlockers = [
    ...providerReadiness.issues,
    ...(input.marketQualification.qualifiedProviderCount < 3 ||
        input.marketQualification.qualifiedThreeSourceMatches === 0
      ? ["Verified three-source player-level market consensus unavailable."] : []),
    ...(!input.automaticInjuryTimelineSourceVerified
      ? ["Verified automatic injury return timelines unavailable."] : []),
    ...defense.issues,
    ...(!input.fantasyChampionshipWeekVerified
      ? ["Fantasy championship week unverified."] : []),
    "Verified lineup settings and Yahoo publication permissions required.",
    "Independent projections and historical calibration not verified.",
  ];

  return {
    version: BLTI_FINAL_INTEGRATION_VERSION,
    status: snapshotValid ? "experimental-ready" : "blocked",
    snapshotValid,
    validationReason: validation.valid ? null : validation.reason,
    seasonMatches: season.seasonMatches,
    snapshotFresh: season.fresh,
    invalidAvailabilityCount,
    totalPlayers: input.players.length,
    gradedPlayers: valued.length,
    ungradedPlayers: input.players.length - valued.length,
    zeroGradePlayers: valued.filter(p => p.grade === 0).length,
    coveragePercent: input.players.length
      ? Math.round(1000 * valued.length / input.players.length) / 10 : 0,
    unresolvedInjuryPlayers: input.players.filter(p => p.injuryMultiplier === null).length,
    positionCoverage,
    unresolvedReasons: [...unresolvedReasons].map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
    providerAvailability: input.marketQualification.providers,
    degradedProviderCoverage: input.marketQualification.providers.some(p => p.status === "unavailable"),
    qualifiedMarketProviders: input.marketQualification.qualifiedProviderCount,
    threeSourceMatches: input.marketQualification.qualifiedThreeSourceMatches,
    defenseScoringComplete: defense.scoringComplete,
    defenseScoringIssues: defense.issues,
    kickerEvidence: input.kickerEvidence,
    lineupSettingsVerified: false,
    yahooPublicationVerified: false,
    officialActivationBlockers,
    officialRulingsEnabled: false,
    previousSeasonGradeCarryover: false,
  };
}
