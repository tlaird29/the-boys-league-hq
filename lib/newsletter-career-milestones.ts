
import {
  isActiveManager,
} from "./league-managers";

import {
  getEligibleHistoricalGames,
  getHistoricalGameWinner,
  type HistoricalNewsletterGame,
} from "./newsletter-historical-matchups";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

export const CAREER_MILESTONE_POLICY =
  Object.freeze({
    winMilestones: [25, 50, 75, 100, 125, 150],
    pointMilestones: [
      5000,
      10000,
      15000,
      20000,
      25000,
      30000,
    ],
  });

function crossedMilestone(
  previous: number,
  current: number,
  milestones: readonly number[]
): number | null {

  return [...milestones]
    .reverse()
    .find(value =>
      previous < value &&
      current >= value
    ) ?? null;
}

export function buildCareerMilestoneStorylines(
  games: readonly HistoricalNewsletterGame[],
  currentGame: HistoricalNewsletterGame,
  context: NewsletterMatchupContext,
  careerCoverageVerified: boolean
): HistoricalStoryline[] {

  if (
    careerCoverageVerified !== true ||
    currentGame.season !== context.season ||
    currentGame.week !== context.week ||
    context.managerIds.length !== 2 ||
    !context.managerIds.includes(
      currentGame.managerA
    ) ||
    !context.managerIds.includes(
      currentGame.managerB
    )
  ) {
    return [];
  }

  const currentEligible =
    getEligibleHistoricalGames(
      [currentGame],
      {
        ...context,
        week: context.week + 1,
      }
    );

  if (currentEligible.length !== 1) {
    return [];
  }

  const previousGames =
    getEligibleHistoricalGames(
      games,
      context
    );

  const storylines: HistoricalStoryline[] = [];

  for (const managerId of context.managerIds) {

    if (!isActiveManager(managerId)) {
      continue;
    }

    const managerGames =
      previousGames.filter(game =>
        game.managerA === managerId ||
        game.managerB === managerId
      );

    const previousWins =
      managerGames.filter(game =>
        getHistoricalGameWinner(game) ===
          managerId
      ).length;

    const currentWins =
      previousWins +
      (
        getHistoricalGameWinner(currentGame) ===
          managerId
          ? 1
          : 0
      );

    const previousPoints =
      managerGames.reduce(
        (total, game) =>
          total +
          (
            game.managerA === managerId
              ? game.scoreA
              : game.scoreB
          ),
        0
      );

    const currentPoints =
      previousPoints +
      (
        currentGame.managerA === managerId
          ? currentGame.scoreA
          : currentGame.scoreB
      );

    const milestones = [
      {
        type: "wins",
        value: crossedMilestone(
          previousWins,
          currentWins,
          CAREER_MILESTONE_POLICY.winMilestones
        ),
        total: currentWins,
      },
      {
        type: "points",
        value: crossedMilestone(
          previousPoints,
          currentPoints,
          CAREER_MILESTONE_POLICY.pointMilestones
        ),
        total: currentPoints,
      },
    ];

    for (const milestone of milestones) {

      if (milestone.value === null) {
        continue;
      }

      const key =
        `career:${managerId}:` +
        `${milestone.type}:${milestone.value}`;

      storylines.push({
        id: key,
        category: "career-milestone",
        managerIds: [managerId],
        season: context.season,
        week: context.week,
        fact:
          `${managerId} reached the ` +
          `${milestone.value.toLocaleString("en-US")} ` +
          `career ${milestone.type} milestone ` +
          `this week. Verified career total: ` +
          `${Number(
            milestone.total.toFixed(2)
          ).toLocaleString("en-US")}. ` +
          `Regular-season and championship-playoff ` +
          `games are included.`,
        evidence: {
          source: "historical-career-results",
          recordId: currentGame.id,
          revision: currentGame.revision,
          verified: true,
        },
        importance: 95,
        storylineKey: key,
      });
    }
  }

  return storylines;
}
