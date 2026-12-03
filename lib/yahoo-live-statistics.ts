import type { Game } from "./season-analysis";

export type LiveTeamRecord = {
  key: string;
  name: string;
  games: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  pointsPerGame: number;
  pointDifferential: number;
  highestScore: number;
  lowestScore: number;
  longestWinningStreak: number;
  longestLosingStreak: number;
  goatAwards: number;
  bumAwards: number;
};

export type LiveWeekResult = {
  week: number;
  scoringFinal: boolean;
  games: Game[];
};

export const LIVE_STATISTICS_POLICY = Object.freeze({
  version: "1.0.0",
  maximumWeeksPerRequest: 3,
  expectedTeams: 10,
  expectedMatchups: 5,
  historicalRetention: false,
  publicationEnabled: false,
  automaticRetrieval: false,
});

function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function calculateLiveStatistics(
  weeks: readonly LiveWeekResult[]
) {
  const records = new Map<
    string,
    LiveTeamRecord
  >();

  const streaks = new Map<
    string,
    { wins: number; losses: number }
  >();

  const verifiedWeeks: number[] = [];
  const excludedWeeks: number[] = [];
  const issues: string[] = [];

  const seenWeeks = new Set<number>();

  const weeklyAwards: {
    week: number;
    goats: {
      key: string;
      name: string;
      points: number;
    }[];
    bums: {
      key: string;
      name: string;
      points: number;
    }[];
  }[] = [];

  const rivalries = new Map<
    string,
    {
      firstKey: string;
      secondKey: string;
      firstName: string;
      secondName: string;
      games: number;
      firstWins: number;
      secondWins: number;
      ties: number;
    }
  >();

  const sortedWeeks = [...weeks].sort(
    (a, b) => a.week - b.week
  );

  for (const result of sortedWeeks) {
    if (
      !Number.isInteger(result.week) ||
      result.week < 1 ||
      result.week > 18
    ) {
      throw new Error(
        "Invalid statistical week."
      );
    }

    if (seenWeeks.has(result.week)) {
      throw new Error(
        "Duplicate statistical week."
      );
    }

    seenWeeks.add(result.week);

    const teams = result.games.flatMap(
      game => [game.a, game.b]
    );

    const valid =
      result.scoringFinal &&
      result.games.length ===
        LIVE_STATISTICS_POLICY.expectedMatchups &&
      teams.length ===
        LIVE_STATISTICS_POLICY.expectedTeams &&
      new Set(
        teams.map(team => team.key)
      ).size ===
        LIVE_STATISTICS_POLICY.expectedTeams &&
      result.games.every(
        game =>
          game.week === result.week &&
          game.a.key !== game.b.key
      ) &&
      teams.every(
        team =>
          Boolean(team.key.trim()) &&
          Boolean(team.name.trim()) &&
          Number.isFinite(team.points)
      );

    if (!valid) {
      excludedWeeks.push(result.week);

      issues.push(
        `Week ${result.week}: incomplete ` +
        "or unverified scoring coverage."
      );

      streaks.clear();
      continue;
    }

    const previousWeek =
      verifiedWeeks.at(-1);

    if (
      previousWeek !== undefined &&
      result.week !== previousWeek + 1
    ) {
      streaks.clear();
    }

    verifiedWeeks.push(result.week);

    const highest = Math.max(
      ...teams.map(team => team.points)
    );

    const lowest = Math.min(
      ...teams.map(team => team.points)
    );

    const goats = teams.filter(
      team => team.points === highest
    );

    const bums = teams.filter(
      team => team.points === lowest
    );

    weeklyAwards.push({
      week: result.week,
      goats,
      bums,
    });

    for (const game of result.games) {
      for (const [team, opponent] of [
        [game.a, game.b],
        [game.b, game.a],
      ]) {
        const record =
          records.get(team.key) ?? {
            key: team.key,
            name: team.name,
            games: 0,
            wins: 0,
            losses: 0,
            ties: 0,
            pointsFor: 0,
            pointsAgainst: 0,
            pointsPerGame: 0,
            pointDifferential: 0,
            highestScore: team.points,
            lowestScore: team.points,
            longestWinningStreak: 0,
            longestLosingStreak: 0,
            goatAwards: 0,
            bumAwards: 0,
          };

        const streak =
          streaks.get(team.key) ?? {
            wins: 0,
            losses: 0,
          };

        record.name = team.name;
        record.games++;

        record.pointsFor += team.points;
        record.pointsAgainst += opponent.points;

        record.highestScore = Math.max(
          record.highestScore,
          team.points
        );

        record.lowestScore = Math.min(
          record.lowestScore,
          team.points
        );

        if (team.points > opponent.points) {
          record.wins++;
          streak.wins++;
          streak.losses = 0;
        } else if (
          team.points < opponent.points
        ) {
          record.losses++;
          streak.losses++;
          streak.wins = 0;
        } else {
          record.ties++;
          streak.wins = 0;
          streak.losses = 0;
        }

        record.longestWinningStreak =
          Math.max(
            record.longestWinningStreak,
            streak.wins
          );

        record.longestLosingStreak =
          Math.max(
            record.longestLosingStreak,
            streak.losses
          );

        if (team.points === highest) {
          record.goatAwards++;
        }

        if (team.points === lowest) {
          record.bumAwards++;
        }

        records.set(team.key, record);
        streaks.set(team.key, streak);
      }

      const [first, second] =
        [game.a, game.b].sort(
          (a, b) => a.key.localeCompare(b.key)
        );

      const rivalryKey =
        `${first.key}::${second.key}`;

      const rivalry =
        rivalries.get(rivalryKey) ?? {
          firstKey: first.key,
          secondKey: second.key,
          firstName: first.name,
          secondName: second.name,
          games: 0,
          firstWins: 0,
          secondWins: 0,
          ties: 0,
        };

      rivalry.firstName = first.name;
      rivalry.secondName = second.name;
      rivalry.games++;

      if (first.points > second.points) {
        rivalry.firstWins++;
      } else if (
        first.points < second.points
      ) {
        rivalry.secondWins++;
      } else {
        rivalry.ties++;
      }

      rivalries.set(rivalryKey, rivalry);
    }
  }

  const standings = [...records.values()]
    .map(record => ({
      ...record,

      pointsFor: round(record.pointsFor),

      pointsAgainst: round(
        record.pointsAgainst
      ),

      pointsPerGame: round(
        record.pointsFor / record.games
      ),

      pointDifferential: round(
        record.pointsFor -
        record.pointsAgainst
      ),
    }))
    .sort(
      (a, b) =>
        b.wins - a.wins ||
        b.pointsFor - a.pointsFor ||
        a.key.localeCompare(b.key)
    );

  return {
    status:
      verifiedWeeks.length === 0
        ? "unavailable"
        : excludedWeeks.length > 0
          ? "partial"
          : "calculated",

    requestedWeeks: sortedWeeks.map(
      week => week.week
    ),

    verifiedWeeks,
    excludedWeeks,
    issues,
    standings,
    weeklyAwards,

    rivalries: [...rivalries.values()].sort(
      (a, b) => b.games - a.games
    ),

    totalMatchups:
      verifiedWeeks.length *
      LIVE_STATISTICS_POLICY.expectedMatchups,

    officialStandings: false,
    fullSeasonVerified: false,
    managerIdentitiesVerified: false,
    databaseWrites: 0,
    publicationEnabled: false,
  };
}