import {
  calculateSeasonAwardStatistics,
  type ManagerAwardStatistics,
} from "./season-award-statistics";

import type {
  SeasonAwardsInput,
} from "./season-awards";

export const MANAGER_SUPERLATIVE_POLICY = {
  version: "1.0.0",

  regularSeasonComparisons: true,

  includePlayoffMarginRecords: true,

  includeConsolationGames: false,

  sharedWinners: true,

  automaticPublicationEnabled: false,
} as const;

export type ManagerSuperlativeWinner = {
  managerId: string;
  managerName: string;
  teamName: string;
  value: number;
  week?: number;
  opponentManagerId?: string;
  opponentTeamName?: string;
  isPlayoffs?: boolean;
};

export type ManagerSuperlative = {
  id: string;
  name: string;
  description: string;
  unit: string;
  scope: "regular-season" | "combined";
  status: "calculated" | "unavailable";
  winners: ManagerSuperlativeWinner[];
};

function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function calculateManagerSeasonSuperlatives(
  input: SeasonAwardsInput
) {
  const statistics =
    calculateSeasonAwardStatistics(input);

  const superlatives:
    ManagerSuperlative[] = [];

  function result(
    verified: boolean,
    issues: string[]
  ) {
    return {
      season: input.season,

      policyVersion:
        MANAGER_SUPERLATIVE_POLICY.version,

      verified,

      issues,

      superlatives:
        verified ? superlatives : [],

      totalSuperlatives:
        verified ? superlatives.length : 0,

      readyForPublication: false,

      yahooRequests: 0,
      aiRequests: 0,
      databaseWrites: 0,
      emailsSent: 0,
    };
  }

  if (!statistics.verified) {
    return result(
      false,
      statistics.issues
    );
  }

  function add(
    id: string,
    name: string,
    description: string,
    unit: string,
    scope: ManagerSuperlative["scope"],
    candidates: ManagerSuperlativeWinner[],
    direction: "highest" | "lowest" = "highest"
  ) {
    const values =
      candidates.map(row => row.value);

    const target =
      direction === "highest"
        ? Math.max(...values)
        : Math.min(...values);

    const winners =
      candidates
        .filter(
          row => row.value === target
        )
        .sort(
          (a, b) =>
            a.managerId.localeCompare(
              b.managerId
            ) ||
            (a.week ?? 0) -
              (b.week ?? 0)
        );

    superlatives.push({
      id,
      name,
      description,
      unit,
      scope,

      status:
        winners.length > 0
          ? "calculated"
          : "unavailable",

      winners,
    });
  }

  function candidates(
    select: (
      manager: ManagerAwardStatistics
    ) => number | null
  ): ManagerSuperlativeWinner[] {
    return statistics.managers.flatMap(
      manager => {
        const value = select(manager);

        if (
          value === null ||
          !Number.isFinite(value)
        ) {
          return [];
        }

        return [{
          managerId:
            manager.managerId,

          managerName:
            manager.managerName,

          teamName:
            manager.teamName,

          value,
        }];
      }
    );
  }

  add(
    "best-regular-season-record",
    "Best Regular-Season Record",
    "Highest regular-season winning percentage.",
    "%",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeason.winPercentage
    )
  );

  add(
    "best-scoring-average",
    "Best Scoring Average",
    "Highest regular-season points per game.",
    "points per game",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeason.pointsPerGame
    )
  );

  add(
    "longest-winning-streak",
    "Longest Winning Streak",
    "Most consecutive regular-season victories.",
    "games",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeason
          .longestWinningStreak
    ).filter(row => row.value > 0)
  );

  add(
    "longest-losing-streak",
    "Longest Losing Streak",
    "Most consecutive regular-season defeats.",
    "games",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeason
          .longestLosingStreak
    ).filter(row => row.value > 0)
  );

  add(
    "toughest-schedule",
    "Toughest Schedule",
    "Highest average opponent score during the regular season.",
    "points against per game",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeason
          .pointsAgainstPerGame
    )
  );

  add(
    "easiest-schedule",
    "Easiest Schedule",
    "Lowest average opponent score during the regular season.",
    "points against per game",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeason
          .pointsAgainstPerGame
    ),
    "lowest"
  );

  add(
    "best-point-differential",
    "Best Point Differential",
    "Largest regular-season points-for minus points-against total.",
    "points",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeason
          .pointDifferential
    )
  );

  add(
    "worst-point-differential",
    "Worst Point Differential",
    "Lowest regular-season points-for minus points-against total.",
    "points",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeason
          .pointDifferential
    ),
    "lowest"
  );

  add(
    "most-goat-trophies",
    "Most GOAT Trophies",
    "Most regular-season highest-scoring team trophies.",
    "trophies",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeasonGoatAwards
    )
  );

  add(
    "most-bum-trophies",
    "Most BUM Trophies",
    "Most regular-season lowest-scoring team trophies.",
    "trophies",
    "regular-season",
    candidates(
      manager =>
        manager.regularSeasonBumAwards
    )
  );

  const managers = new Map(
    statistics.managers.map(
      manager => [
        manager.managerId,
        manager,
      ]
    )
  );

  const victories:
    ManagerSuperlativeWinner[] = [];

  for (const game of input.games) {
    if (
      game.season !== input.season ||
      !game.winnerManagerId
    ) {
      continue;
    }

    const winner =
      game.winnerManagerId ===
        game.a.managerId
        ? game.a
        : game.b;

    const opponent =
      game.winnerManagerId ===
        game.a.managerId
        ? game.b
        : game.a;

    const manager =
      managers.get(winner.managerId);

    if (!manager) {
      return result(false, [
        "Unknown manager in verified matchup.",
      ]);
    }

    victories.push({
      managerId: winner.managerId,

      managerName: manager.managerName,

      teamName: winner.teamName,

      value: round(
        winner.points -
          opponent.points
      ),

      week: game.week,

      opponentManagerId:
        opponent.managerId,

      opponentTeamName:
        opponent.teamName,

      isPlayoffs:
        game.isPlayoffs,
    });
  }

  add(
    "largest-victory",
    "Largest Margin of Victory",
    "Largest winning margin in a regular-season or championship-playoff matchup.",
    "points",
    "combined",
    victories
  );

  add(
    "closest-victory",
    "Closest Victory",
    "Smallest official winning margin, including playoff tiebreak victories.",
    "points",
    "combined",
    victories,
    "lowest"
  );

  return result(true, []);
}

export type ManagerSeasonSuperlatives =
  ReturnType<
    typeof calculateManagerSeasonSuperlatives
  >;