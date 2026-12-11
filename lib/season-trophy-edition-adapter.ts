import {
  reconcileSeasonAwards,
} from "./season-award-reconciliation";

import {
  validateTrophyEdition,
  type WeeklyTrophyEdition,
  type WeeklyTrophy,
} from "./weekly-trophy-collection";

import type {
  SeasonAwardsInput,
} from "./season-awards";

export function prepareSeasonTrophyEdition(
  input: SeasonAwardsInput,
  publicationAuthorized: boolean
) {
  const blocked = (
    issues: string[]
  ) => ({
    status: "blocked" as const,
    season: input.season,
    issues,
    edition: null,
    databaseWrites: 0,
    automaticPublicationEnabled: false,
  });

  if (publicationAuthorized !== true) {
    return blocked([
      "Publication authorization is required.",
    ]);
  }

  const reconciliation =
    reconcileSeasonAwards(input);

  if (!reconciliation.verified) {
    return blocked(
      reconciliation.issues
    );
  }

  const statistics =
    reconciliation.statistics;

  const managers = new Map(
    statistics.managers.map(
      manager => [
        manager.managerId,
        manager,
      ]
    )
  );

  const weeklyTrophies: WeeklyTrophy[] = [];

  for (const week of statistics.weekly) {
    for (const trophyType of [
      "goat",
      "bum",
    ] as const) {
      const recipients =
        trophyType === "goat"
          ? week.goatManagerIds
          : week.bumManagerIds;

      const score =
        trophyType === "goat"
          ? week.highestScore
          : week.lowestScore;

      for (const id of recipients) {
        const manager = managers.get(id);

        if (!manager) {
          return blocked([
            "Unknown trophy recipient.",
          ]);
        }

        const game = input.games.find(
          item =>
            item.season === input.season &&
            item.week === week.week &&
            (
              item.a.managerId === id ||
              item.b.managerId === id
            )
        );

        if (!game) {
          return blocked([
            "Missing weekly trophy matchup.",
          ]);
        }

        const team =
          game.a.managerId === id
            ? game.a
            : game.b;

        weeklyTrophies.push({
          week: week.week,
          trophyType,
          managerId: id,
          managerName: manager.managerName,
          teamName: team.teamName,
          score,
          isPlayoffs: week.isPlayoffs,
        });
      }
    }
  }

  const edition: WeeklyTrophyEdition = {
    season: input.season,

    seasonComplete:
      input.finalSeason?.finished === true,

    historicalCoverageVerified:
      input.historicalCoverageVerified,

    publicationAuthorized,

    startWeek: input.startWeek,

    regularSeasonEndWeek:
      input.regularSeasonEndWeek,

    championshipWeek:
      input.regularSeasonEndWeek + 3,

    managers: statistics.managers.map(
      manager => ({
        managerId: manager.managerId,
        managerName: manager.managerName,
        teamName: manager.teamName,

        regularSeasonGoatTrophies:
          manager.regularSeasonGoatAwards,

        regularSeasonBumTrophies:
          manager.regularSeasonBumAwards,

        playoffGoatTrophies:
          manager.playoffGoatAwards,

        playoffBumTrophies:
          manager.playoffBumAwards,
      })
    ),

    weeks: statistics.weekly.map(
      week => ({
        week: week.week,
        isPlayoffs: week.isPlayoffs,
        teamCount: week.teams,
        highestScore: week.highestScore,
        lowestScore: week.lowestScore,
      })
    ),

    weeklyTrophies,
  };

  const validation =
    validateTrophyEdition(edition);

  if (!validation.valid) {
    return blocked(validation.issues);
  }

  return {
    status: "prepared" as const,
    season: input.season,
    issues: [] as string[],
    edition,
    databaseWrites: 0,
    automaticPublicationEnabled: false,
  };
}