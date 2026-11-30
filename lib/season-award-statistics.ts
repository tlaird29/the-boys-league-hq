import {
  calculateSeasonAwards,
  type SeasonAwardsInput,
} from "./season-awards";

import {
  findManagerById,
} from "./league-managers";

export const SEASON_AWARD_STATISTICS_POLICY = {
  version: "1.0.0",

  minimumSeason: 2020,

  requireCompletedSeason: true,

  requireVerifiedCoverage: true,

  includeChampionshipPlayoffs: true,

  includeConsolationGames: false,

  sharedWeeklyHonors: true,

  automaticPublicationEnabled: false,
} as const;

type Outcome = "W" | "L" | "T";

type SeasonRecord = {
  games: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  pointsPerGame: number | null;
  pointsAgainstPerGame: number | null;
  pointDifferential: number;
  winPercentage: number | null;
  highestScore: number | null;
  lowestScore: number | null;
  longestWinningStreak: number;
  longestLosingStreak: number;
};

type MutableRecord = {
  games: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  highestScore: number | null;
  lowestScore: number | null;
  currentWinningStreak: number;
  currentLosingStreak: number;
  longestWinningStreak: number;
  longestLosingStreak: number;
};

export type ManagerAwardStatistics = {
  managerId: string;
  managerName: string;
  teamName: string;
  finalRank: number;

  regularSeason: SeasonRecord;

  playoffs: SeasonRecord;

  combined: SeasonRecord;

  weeklyGoatAwards: number;

  weeklyBumAwards: number;

  regularSeasonGoatAwards: number;

  regularSeasonBumAwards: number;

  playoffGoatAwards: number;

  playoffBumAwards: number;

  championshipWinner: boolean;

  playoffParticipant: boolean;
};

export type WeeklyAwardStatistics = {
  week: number;

  isPlayoffs: boolean;

  teams: number;

  highestScore: number;

  lowestScore: number;

  goatManagerIds: string[];

  bumManagerIds: string[];
};

type MutableManager = {
  managerId: string;
  managerName: string;
  teamName: string;
  finalRank: number;

  regularSeason: MutableRecord;

  playoffs: MutableRecord;

  combined: MutableRecord;

  weeklyGoatAwards: number;

  weeklyBumAwards: number;

  regularSeasonGoatAwards: number;

  regularSeasonBumAwards: number;

  playoffGoatAwards: number;

  playoffBumAwards: number;
};

function round(value: number) {
  return Math.round(value * 100) / 100;
}

function emptyRecord(): MutableRecord {
  return {
    games: 0,

    wins: 0,

    losses: 0,

    ties: 0,

    pointsFor: 0,

    pointsAgainst: 0,

    highestScore: null,

    lowestScore: null,

    currentWinningStreak: 0,

    currentLosingStreak: 0,

    longestWinningStreak: 0,

    longestLosingStreak: 0,
  };
}

function addGame(
  record: MutableRecord,
  outcome: Outcome,
  points: number,
  opponentPoints: number
) {
  record.games++;

  record.pointsFor += points;

  record.pointsAgainst += opponentPoints;

  record.highestScore =
    record.highestScore === null
      ? points
      : Math.max(
          record.highestScore,
          points
        );

  record.lowestScore =
    record.lowestScore === null
      ? points
      : Math.min(
          record.lowestScore,
          points
        );

  if (outcome === "W") {
    record.wins++;

    record.currentWinningStreak++;

    record.currentLosingStreak = 0;
  } else if (outcome === "L") {
    record.losses++;

    record.currentLosingStreak++;

    record.currentWinningStreak = 0;
  } else {
    record.ties++;

    record.currentWinningStreak = 0;

    record.currentLosingStreak = 0;
  }

  record.longestWinningStreak =
    Math.max(
      record.longestWinningStreak,
      record.currentWinningStreak
    );

  record.longestLosingStreak =
    Math.max(
      record.longestLosingStreak,
      record.currentLosingStreak
    );
}

function summarize(
  record: MutableRecord
): SeasonRecord {
  return {
    games: record.games,

    wins: record.wins,

    losses: record.losses,

    ties: record.ties,

    pointsFor:
      round(record.pointsFor),

    pointsAgainst:
      round(record.pointsAgainst),

    pointsPerGame:
      record.games > 0
        ? round(
            record.pointsFor /
              record.games
          )
        : null,

    pointsAgainstPerGame:
      record.games > 0
        ? round(
            record.pointsAgainst /
              record.games
          )
        : null,

    pointDifferential:
      round(
        record.pointsFor -
          record.pointsAgainst
      ),

    winPercentage:
      record.games > 0
        ? round(
            (
              (
                record.wins +
                record.ties * 0.5
              ) /
              record.games
            ) * 100
          )
        : null,

    highestScore:
      record.highestScore === null
        ? null
        : round(record.highestScore),

    lowestScore:
      record.lowestScore === null
        ? null
        : round(record.lowestScore),

    longestWinningStreak:
      record.longestWinningStreak,

    longestLosingStreak:
      record.longestLosingStreak,
  };
}

export function calculateSeasonAwardStatistics(
  input: SeasonAwardsInput
) {
  const base =
    calculateSeasonAwards(input);

  function blocked(
    issues: string[]
  ) {
    return {
      season: input.season,

      policyVersion:
        SEASON_AWARD_STATISTICS_POLICY.version,

      verified: false,

      status: "blocked" as const,

      issues,

      awards: base.awards,

      managers:
        [] as ManagerAwardStatistics[],

      weekly:
        [] as WeeklyAwardStatistics[],

      totalMatchups: 0,

      regularSeasonMatchups: 0,

      playoffMatchups: 0,

      readyForPublication: false,

      yahooRequests: 0,

      aiRequests: 0,

      databaseWrites: 0,

      emailsSent: 0,
    };
  }

  if (
    !base.verified ||
    !input.finalSeason
  ) {
    return blocked(base.issues);
  }

  try {
    const managers =
      new Map<string, MutableManager>();

    for (
      const team
      of input.finalSeason.standings
    ) {
      managers.set(
        team.managerId,
        {
          managerId: team.managerId,

          managerName:
            findManagerById(
              team.managerId
            )?.name ??
            input.managerNames?.[
              team.managerId
            ]?.trim() ??
            team.managerId,

          teamName: team.teamName,

          finalRank: team.rank,

          regularSeason: emptyRecord(),

          playoffs: emptyRecord(),

          combined: emptyRecord(),

          weeklyGoatAwards: 0,

          weeklyBumAwards: 0,

          regularSeasonGoatAwards: 0,

          regularSeasonBumAwards: 0,

          playoffGoatAwards: 0,

          playoffBumAwards: 0,
        }
      );
    }

    const games =
      input.games
        .filter(
          game =>
            game.season === input.season
        )
        .sort(
          (a, b) => a.week - b.week
        );

    const weeks =
      [...new Set(
        games.map(game => game.week)
      )].sort((a, b) => a - b);

    const weekly:
      WeeklyAwardStatistics[] = [];

    for (const week of weeks) {
      const weekGames =
        games.filter(
          game => game.week === week
        );

      const isPlayoffs =
        week > input.regularSeasonEndWeek;

      const performances: {
        managerId: string;
        points: number;
      }[] = [];

      for (const game of weekGames) {
        if (
          game.winnerManagerId !== null &&
          game.winnerManagerId !==
            game.a.managerId &&
          game.winnerManagerId !==
            game.b.managerId
        ) {
          throw new Error(
            `Week ${week}: invalid official winner.`
          );
        }

        for (
          const [team, opponent]
          of [
            [game.a, game.b],
            [game.b, game.a],
          ]
        ) {
          const manager =
            managers.get(
              team.managerId
            );

          if (!manager) {
            throw new Error(
              "Unknown season participant."
            );
          }

          if (
            !Number.isFinite(team.points) ||
            !Number.isFinite(opponent.points)
          ) {
            throw new Error(
              "Invalid matchup score."
            );
          }

          const outcome: Outcome =
            game.winnerManagerId === null
              ? "T"
              : game.winnerManagerId ===
                  team.managerId
                ? "W"
                : "L";

          const phase =
            isPlayoffs
              ? manager.playoffs
              : manager.regularSeason;

          addGame(
            phase,
            outcome,
            team.points,
            opponent.points
          );

          addGame(
            manager.combined,
            outcome,
            team.points,
            opponent.points
          );

          performances.push({
            managerId:
              team.managerId,

            points:
              round(team.points),
          });
        }
      }

      const highestScore =
        Math.max(
          ...performances.map(
            row => row.points
          )
        );

      const lowestScore =
        Math.min(
          ...performances.map(
            row => row.points
          )
        );

      const goatManagerIds =
        performances
          .filter(
            row =>
              row.points === highestScore
          )
          .map(row => row.managerId)
          .sort();

      const bumManagerIds =
        performances
          .filter(
            row =>
              row.points === lowestScore
          )
          .map(row => row.managerId)
          .sort();

      for (const id of goatManagerIds) {
        const manager =
          managers.get(id)!;

        manager.weeklyGoatAwards++;

        if (isPlayoffs) {
          manager.playoffGoatAwards++;
        } else {
          manager.regularSeasonGoatAwards++;
        }
      }

      for (const id of bumManagerIds) {
        const manager =
          managers.get(id)!;

        manager.weeklyBumAwards++;

        if (isPlayoffs) {
          manager.playoffBumAwards++;
        } else {
          manager.regularSeasonBumAwards++;
        }
      }

      weekly.push({
        week,

        isPlayoffs,

        teams: performances.length,

        highestScore,

        lowestScore,

        goatManagerIds,

        bumManagerIds,
      });
    }

    const summaries:
      ManagerAwardStatistics[] =
        [...managers.values()]
          .map(manager => ({
            managerId:
              manager.managerId,

            managerName:
              manager.managerName,

            teamName:
              manager.teamName,

            finalRank:
              manager.finalRank,

            regularSeason:
              summarize(
                manager.regularSeason
              ),

            playoffs:
              summarize(
                manager.playoffs
              ),

            combined:
              summarize(
                manager.combined
              ),

            weeklyGoatAwards:
              manager.weeklyGoatAwards,

            weeklyBumAwards:
              manager.weeklyBumAwards,

            regularSeasonGoatAwards:
              manager.regularSeasonGoatAwards,

            regularSeasonBumAwards:
              manager.regularSeasonBumAwards,

            playoffGoatAwards:
              manager.playoffGoatAwards,

            playoffBumAwards:
              manager.playoffBumAwards,

            championshipWinner:
              manager.finalRank === 1,

            playoffParticipant:
              manager.playoffs.games > 0,
          }))
          .sort(
            (a, b) =>
              a.finalRank - b.finalRank
          );

    const regularSeasonMatchups =
      games.filter(
        game => !game.isPlayoffs
      ).length;

    const playoffMatchups =
      games.filter(
        game => game.isPlayoffs
      ).length;

    const combinedGames =
      summaries.reduce(
        (sum, manager) =>
          sum + manager.combined.games,
        0
      );

    if (
      combinedGames !== games.length * 2
    ) {
      throw new Error(
        "Season matchup totals do not reconcile."
      );
    }

    for (const manager of summaries) {
      if (
        manager.combined.games !==
          manager.regularSeason.games +
          manager.playoffs.games
      ) {
        throw new Error(
          "Manager phase totals do not reconcile."
        );
      }

      if (
        manager.combined.games !==
          manager.combined.wins +
          manager.combined.losses +
          manager.combined.ties
      ) {
        throw new Error(
          "Manager outcome totals do not reconcile."
        );
      }
    }

    return {
      season: input.season,

      policyVersion:
        SEASON_AWARD_STATISTICS_POLICY.version,

      verified: true,

      status: "calculated" as const,

      issues: [] as string[],

      awards: base.awards,

      managers: summaries,

      weekly,

      totalMatchups:
        games.length,

      regularSeasonMatchups,

      playoffMatchups,

      readyForPublication: false,

      yahooRequests: 0,

      aiRequests: 0,

      databaseWrites: 0,

      emailsSent: 0,
    };
  } catch (error) {
    return blocked([
      error instanceof Error
        ? error.message
        : "Annual award statistics calculation failed.",
    ]);
  }
}

export type SeasonAwardStatistics =
  ReturnType<
    typeof calculateSeasonAwardStatistics
  >;