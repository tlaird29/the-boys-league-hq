import {
  runHistoricalManagerReviewDemo,
} from "./historical-manager-review-demo";

import {
  calculateFictionalCareerStatistics,
  type CareerGame,
  type CareerSeason,
} from "./historical-career-statistics";

export const CAREER_DEMO_SCENARIOS = [
  { value: "valid", label: "Complete career history" },
  { value: "unresolved", label: "Unresolved manager identity" },
  { value: "missing-season", label: "Missing historical season" },
  { value: "incomplete-week", label: "Incomplete matchup coverage" },
] as const;

export type CareerDemoScenario =
  (typeof CAREER_DEMO_SCENARIOS)[number]["value"];

function createGame(
  season: number,
  week: number,
  teamA: string,
  teamB: string,
  phase: CareerGame["phase"],
  pointsA = 150,
  pointsB = 100
): CareerGame {
  return {
    season,
    week,
    teamA,
    teamB,
    phase,
    pointsA,
    pointsB,
    completed: true,
    winnerTeamKey:
      pointsA > pointsB
        ? teamA
        : pointsB > pointsA
          ? teamB
          : phase === "regular"
            ? null
            : teamA,
  };
}

export function runHistoricalCareerDemo(
  scenario: CareerDemoScenario = "valid"
) {
  const identities = runHistoricalManagerReviewDemo(
    scenario === "unresolved"
      ? "unresolved"
      : "valid"
  );

  const fixture = runHistoricalManagerReviewDemo(
    "valid"
  );

  let seasons: CareerSeason[] =
    fixture.expectedSeasons.map(season => {
      const audit = fixture.seasonAudits.find(
        item => item.season === season
      );

      if (!audit || !audit.verified) {
        throw new Error(
          "Fictional identity fixture unavailable."
        );
      }

      const teams = audit.resolved
        .map(team => team.teamKey)
        .sort();

      if (teams.length !== 10) {
        throw new Error(
          "Invalid fictional team count."
        );
      }

      const regularEnd =
        season === 2020 ? 13 : 14;

      const completedThrough =
        season === 2026
          ? 13
          : regularEnd + 3;

      const games: CareerGame[] = [];

      for (
        let week = 1;
        week <= Math.min(
          regularEnd,
          completedThrough
        );
        week++
      ) {
        const rotation = (week - 1) % 10;

        const ordered = [
          ...teams.slice(rotation),
          ...teams.slice(0, rotation),
        ];

        for (
          let index = 0;
          index < 10;
          index += 2
        ) {
          games.push(
            createGame(
              season,
              week,
              ordered[index],
              ordered[index + 1],
              "regular",
              150 + index,
              100 + index
            )
          );
        }
      }

      if (completedThrough > regularEnd) {
        const rounds = [
          [
            [0, 7],
            [1, 6],
            [2, 5],
            [3, 4],
          ],
          [
            [0, 3],
            [1, 2],
            [4, 7],
            [5, 6],
          ],
          [
            [0, 1],
            [2, 3],
            [4, 5],
            [6, 7],
          ],
        ];

        rounds.forEach((pairs, round) => {
          const championshipCount =
            [4, 2, 1][round];

          pairs.forEach(([a, b], index) => {
            games.push(
              createGame(
                season,
                regularEnd + round + 1,
                teams[a],
                teams[b],
                index < championshipCount
                  ? "championship"
                  : "placement"
              )
            );
          });
        });
      }

      return {
        season,
        regularSeasonEndWeek: regularEnd,
        completedThroughWeek: completedThrough,
        seasonCompleted:
          completedThrough === regularEnd + 3,
        games,
      };
    });

  if (scenario === "missing-season") {
    seasons = seasons.filter(
      season => season.season !== 2022
    );
  }

  if (scenario === "incomplete-week") {
    seasons = seasons.map((season, index) =>
      index === 0
        ? {
            ...season,
            games: season.games.slice(1),
          }
        : season
    );
  }

  const result =
    calculateFictionalCareerStatistics({
      source: "fictional-fixture",
      identities,
      seasons,
    });

  return {
    ...result,
    scenario,
    fictionalDataOnly: true,
    completedSeasonCount: result.verified
      ? seasons.filter(
          season => season.seasonCompleted
        ).length
      : 0,
    productionCareerStatisticsEnabled: false,
  };
}

export type CareerDemoResult =
  ReturnType<typeof runHistoricalCareerDemo>;

export type DemoManagerCareer =
  CareerDemoResult["careers"][number];

export const CAREER_SORT_OPTIONS = [
  { value: "wins", label: "Lifetime wins" },
  { value: "percentage", label: "Winning percentage" },
  { value: "points", label: "Total points" },
  { value: "ppg", label: "Points per game" },
  { value: "championships", label: "Championships" },
  { value: "playoff-wins", label: "Playoff wins" },
  { value: "goat", label: "GOAT awards" },
  { value: "bum", label: "BUM awards" },
  { value: "win-streak", label: "Longest win streak" },
  { value: "loss-streak", label: "Longest loss streak" },
] as const;

export type CareerSort =
  (typeof CAREER_SORT_OPTIONS)[number]["value"];

export function sortDemoCareers(
  careers: readonly DemoManagerCareer[],
  sort: CareerSort
) {
  function value(manager: DemoManagerCareer) {
    switch (sort) {
      case "percentage":
        return manager.totals.winningPercentage ?? -Infinity;
      case "points":
        return manager.totals.pointsFor;
      case "ppg":
        return manager.totals.pointsPerGame ?? -Infinity;
      case "championships":
        return manager.championships;
      case "playoff-wins":
        return manager.championship.wins;
      case "goat":
        return manager.goatAwards;
      case "bum":
        return manager.bumAwards;
      case "win-streak":
        return manager.longestWinningStreak;
      case "loss-streak":
        return manager.longestLosingStreak;
      default:
        return manager.totals.wins;
    }
  }

  return [...careers].sort((a, b) => {
    const first = value(a);
    const second = value(b);

    return (
      (first === second ? 0 : second - first) ||
      b.totals.wins - a.totals.wins ||
      a.managerId.localeCompare(b.managerId)
    );
  });
}