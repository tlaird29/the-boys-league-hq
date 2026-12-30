import type { StandalonePlayer } from "./blti-sleeper-player-source";
import type { NflScheduleGame } from "./blti-nfl-completed-week";
import { normalizeDefenseTeam } from "./blti-defense-reconciliation";
import { BLTI_BOYS_SPECIAL_SCORING } from "./blti-boys-special-teams-settings";

type Evidence = {
  season: number;
  throughWeek: number;
  retrievedAt: string;
  records: readonly {
    team: string;
    week: number;
    sacks: number | null;
    interceptions: number | null;
    fumbleRecoveries: number | null;
    tacklesForLoss: number | null;
    safeties: number | null;
    blockedPunts: number | null;
    blockedExtraPoints: number | null;
    blockedFieldGoals: number | null;
    defensiveTouchdowns?: number | null;
    specialTeamsTouchdowns?: number | null;
  }[];
};

export const BLTI_PROVISIONAL_DEFENSE_POLICY = {
  version: "4.9.0-experimental",
  maximumAgeHours: 48,
  minimumGames: 3,
  replacementRank: 11,
  starterBaseline: 3,
  pointsAboveReplacementWeight: 2,
  maximumGrade: 8,
  fullScoringVerified: false,
  officialRulingsEnabled: false,
} as const;

const teams = new Set(
  "ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS".split(" ")
);

export function buildBltiProvisionalDefenseGrades(
  evidence: Evidence | null,
  games: readonly NflScheduleGame[],
  catalog: readonly StandalonePlayer[],
  catalogRetrievedAt: string,
  season: number,
  throughWeek: number,
  now = Date.now()
) {
  const blocked = (reason: string) => ({
    status: "blocked" as const,
    reason,
    players: [],
    officialRulingsEnabled: false,
  });

  const fresh = (date: string) => {
    const age = (now - Date.parse(date)) / 3600000;
    return Number.isFinite(age) &&
      age >= 0 &&
      age <= BLTI_PROVISIONAL_DEFENSE_POLICY.maximumAgeHours;
  };

  if (
    !evidence ||
    evidence.season !== season ||
    season !== BLTI_BOYS_SPECIAL_SCORING.season ||
    evidence.throughWeek !== throughWeek ||
    !Number.isInteger(throughWeek) ||
    throughWeek < 3 ||
    throughWeek > 18 ||
    !fresh(evidence.retrievedAt) ||
    !fresh(catalogRetrievedAt)
  ) {
    return blocked("Current season defense evidence unavailable or stale.");
  }

  const expected = new Set<string>();
  const gameIds = new Set<string>();

  for (const game of games) {
    if (
      game.season !== season ||
      game.gameType !== "REG" ||
      game.week < 1 ||
      game.week > throughWeek
    ) continue;

    const home = normalizeDefenseTeam(game.homeTeam);
    const away = normalizeDefenseTeam(game.awayTeam);

    if (
      !game.gameId ||
      gameIds.has(game.gameId) ||
      !Number.isInteger(game.week) ||
      !teams.has(home) ||
      !teams.has(away) ||
      home === away ||
      game.homeScore === null ||
      game.awayScore === null ||
      !Number.isInteger(game.homeScore) ||
      game.homeScore < 0 ||
      !Number.isInteger(game.awayScore) ||
      game.awayScore < 0
    ) {
      return blocked("Invalid completed game.");
    }

    gameIds.add(game.gameId);

    for (const team of [home, away]) {
      const key = team + ":" + game.week;

      if (expected.has(key)) {
        return blocked("Duplicate scheduled team-week.");
      }

      expected.add(key);
    }
  }

  for (let week = 1; week <= throughWeek; week++) {
    if (![...expected].some(key => key.endsWith(":" + week))) {
      return blocked("Missing completed schedule week.");
    }
  }

  const totals = new Map<string, {
    points: number;
    games: number;
  }>();

  const seen = new Set<string>();
  const w = BLTI_BOYS_SPECIAL_SCORING.defense;

  for (const row of evidence.records) {
    const team = normalizeDefenseTeam(row.team);
    const key = team + ":" + row.week;

    if (!expected.has(key) || seen.has(key)) {
      return blocked("Unmatched or duplicate defense team-week.");
    }

    seen.add(key);

    // Exclude unverified points allowed, touchdowns and returns.
    const components = [
      [row.sacks, w.sacks],
      [row.interceptions, w.interceptions],
      [row.fumbleRecoveries, w.fumbleRecoveries],
      [row.tacklesForLoss, w.tacklesForLoss],
      [row.safeties, w.safeties],
      [row.blockedPunts, w.blockedKicks],
      [row.blockedExtraPoints, w.blockedKicks],
      [row.blockedFieldGoals, w.blockedKicks],
    ];

    let points = 0;

    for (const [value, weight] of components) {
      if (
        value === null ||
        !Number.isFinite(value) ||
        value < 0 ||
        weight === null
      ) {
        return blocked("Incomplete defense event evidence.");
      }

      points += value * weight;
    }

    const total = totals.get(team) ?? {
      points: 0,
      games: 0,
    };

    total.points += points;
    total.games++;

    totals.set(team, total);
  }

  if (
    seen.size !== expected.size ||
    totals.size !== teams.size ||
    [...totals.values()].some(
      t => t.games < BLTI_PROVISIONAL_DEFENSE_POLICY.minimumGames
    )
  ) {
    return blocked("Incomplete scheduled defense coverage.");
  }

  const ids = new Map<string, {
    id: string;
    team: string | null;
  }>();

  for (const player of catalog.filter(p => p.position === "DEF")) {
    const team = normalizeDefenseTeam(player.team ?? "");

    if (
      !player.active ||
      player.source !== "sleeper" ||
      !teams.has(team) ||
      normalizeDefenseTeam(player.id) !== team ||
      ids.has(team)
    ) {
      return blocked("Unverified defense catalog identity.");
    }

    ids.set(team, {
      id: player.id,
      team: player.team,
    });
  }

  if (ids.size !== teams.size) {
    return blocked("Incomplete defense catalog identity.");
  }

  const ranked = [...totals].map(([team, total]) => ({
    ...ids.get(team)!,
    partialEventPointsPerGame: total.points / total.games,
    recordedGames: total.games,
  })).sort((a, b) =>
    b.partialEventPointsPerGame -
    a.partialEventPointsPerGame ||
    a.id.localeCompare(b.id)
  );

  const replacement =
    ranked[BLTI_PROVISIONAL_DEFENSE_POLICY.replacementRank - 1]
      .partialEventPointsPerGame;

  return {
    status: "experimental" as const,
    reason: null,
    players: ranked.map((row, i) => ({
      ...row,
      positionalRank: i + 1,
      positionalPoolSize: ranked.length,
      grade: Math.round(10 * Math.max(0, Math.min(
        BLTI_PROVISIONAL_DEFENSE_POLICY.maximumGrade,
        BLTI_PROVISIONAL_DEFENSE_POLICY.starterBaseline +
          (row.partialEventPointsPerGame - replacement) *
          BLTI_PROVISIONAL_DEFENSE_POLICY.pointsAboveReplacementWeight
      ))) / 10,
    })),
    officialRulingsEnabled: false,
  };
}
