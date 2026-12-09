
import {
  isActiveManager,
} from "./league-managers";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

export type NewsletterSeasonCheckpoint = {
  id: string;
  managerId: string;
  season: number;
  throughWeek: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  regularSeasonOnly: boolean;
  scoringComparable: boolean;
  coverageVerified: boolean;
  verified: boolean;
  revision: number;
};

export type NewsletterSeasonHistory = {
  coverageVerified: boolean;
  checkpoints:
    readonly NewsletterSeasonCheckpoint[];
};

export const SEASON_COMPARISON_POLICY =
  Object.freeze({
    minimumGamesPlayed: 4,
    minimumPriorSeasons: 2,
    notableScoringChange: 0.15,
    notableWinDifference: 3,
  });

function validCheckpoint(
  checkpoint: NewsletterSeasonCheckpoint
): boolean {

  return (
    checkpoint.id.trim().length > 0 &&
    checkpoint.managerId.trim().length > 0 &&
    Number.isInteger(checkpoint.season) &&
    checkpoint.season >= 2020 &&
    Number.isInteger(checkpoint.throughWeek) &&
    checkpoint.throughWeek >= 1 &&
    checkpoint.throughWeek <= 18 &&
    Number.isInteger(checkpoint.gamesPlayed) &&
    checkpoint.gamesPlayed >= 1 &&
    checkpoint.gamesPlayed <=
      checkpoint.throughWeek &&
    Number.isInteger(checkpoint.wins) &&
    Number.isInteger(checkpoint.losses) &&
    Number.isInteger(checkpoint.ties) &&
    checkpoint.wins >= 0 &&
    checkpoint.losses >= 0 &&
    checkpoint.ties >= 0 &&
    checkpoint.wins +
      checkpoint.losses +
      checkpoint.ties ===
        checkpoint.gamesPlayed &&
    Number.isFinite(checkpoint.pointsFor) &&
    checkpoint.regularSeasonOnly === true &&
    checkpoint.scoringComparable === true &&
    checkpoint.coverageVerified === true &&
    checkpoint.verified === true &&
    Number.isSafeInteger(checkpoint.revision) &&
    checkpoint.revision > 0
  );
}

function winPercentage(
  checkpoint: NewsletterSeasonCheckpoint
): number {

  return (
    checkpoint.wins +
    checkpoint.ties * 0.5
  ) / checkpoint.gamesPlayed;
}

function pointsPerGame(
  checkpoint: NewsletterSeasonCheckpoint
): number {

  return (
    checkpoint.pointsFor /
    checkpoint.gamesPlayed
  );
}

function record(
  checkpoint: NewsletterSeasonCheckpoint
): string {

  return (
    `${checkpoint.wins}-${checkpoint.losses}` +
    (
      checkpoint.ties
        ? `-${checkpoint.ties}`
        : ""
    )
  );
}

export function buildSeasonComparisonStorylines(
  history: NewsletterSeasonHistory,
  context: NewsletterMatchupContext
): HistoricalStoryline[] {

  if (history.coverageVerified !== true) {
    return [];
  }

  const ids = new Set<string>();
  const keys = new Set<string>();

  for (const checkpoint of history.checkpoints) {

    const key =
      `${checkpoint.managerId}:` +
      `${checkpoint.season}:` +
      `${checkpoint.throughWeek}`;

    if (
      !validCheckpoint(checkpoint) ||
      ids.has(checkpoint.id) ||
      keys.has(key)
    ) {
      return [];
    }

    ids.add(checkpoint.id);
    keys.add(key);
  }

  const storylines: HistoricalStoryline[] = [];

  for (const managerId of context.managerIds) {

    if (!isActiveManager(managerId)) {
      continue;
    }

    const current =
      history.checkpoints.find(
        checkpoint =>
          checkpoint.managerId === managerId &&
          checkpoint.season === context.season &&
          checkpoint.throughWeek === context.week
      );

    if (
      !current ||
      current.gamesPlayed <
        SEASON_COMPARISON_POLICY
          .minimumGamesPlayed
    ) {
      continue;
    }

    const previous =
      history.checkpoints.filter(
        checkpoint =>
          checkpoint.managerId === managerId &&
          checkpoint.season < context.season &&
          checkpoint.throughWeek ===
            context.week &&
          checkpoint.gamesPlayed ===
            current.gamesPlayed
      );

    if (
      previous.length <
        SEASON_COMPARISON_POLICY
          .minimumPriorSeasons
    ) {
      continue;
    }

    const evidence = {
      source: "verified-season-checkpoints",
      recordId: current.id,
      revision: current.revision,
      verified: true,
    };

    const currentWinRate =
      winPercentage(current);

    const bestPreviousWinRate =
      Math.max(
        ...previous.map(winPercentage)
      );

    if (
      currentWinRate >
        bestPreviousWinRate
    ) {

      const key =
        `best-season-start:${managerId}`;

      storylines.push({
        id:
          `${key}:${context.season}:` +
          `${context.week}`,
        category: "season-history",
        managerIds: [managerId],
        season: context.season,
        week: context.week,
        fact:
          `${managerId}'s ${record(current)} ` +
          `record through Week ${context.week} ` +
          `is better than every comparable ` +
          `checkpoint across the ${previous.length} ` +
          `supplied verified prior seasons.`,
        evidence,
        importance: 88,
        storylineKey: key,
      });
    }

    const lastSeason =
      previous.find(
        checkpoint =>
          checkpoint.season ===
            context.season - 1
      );

    if (!lastSeason) {
      continue;
    }

    const previousAverage =
      pointsPerGame(lastSeason);

    const currentAverage =
      pointsPerGame(current);

    if (previousAverage > 0) {

      const change =
        (
          currentAverage -
          previousAverage
        ) / previousAverage;

      if (
        Math.abs(change) >=
          SEASON_COMPARISON_POLICY
            .notableScoringChange
      ) {

        const key =
          `season-scoring-change:${managerId}`;

        storylines.push({
          id:
            `${key}:${context.season}:` +
            `${context.week}`,
          category: "season-history",
          managerIds: [managerId],
          season: context.season,
          week: context.week,
          fact:
            `${managerId} is averaging ` +
            `${currentAverage.toFixed(2)} points ` +
            `per game through Week ${context.week}, ` +
            `compared with ` +
            `${previousAverage.toFixed(2)} ` +
            `at the same point last season, ` +
            `a ${Math.abs(change * 100).toFixed(1)}% ` +
            `${change > 0 ? "increase" : "decrease"}.`,
          evidence,
          importance:
            Math.min(
              90,
              65 + Math.abs(change) * 50
            ),
          storylineKey: key,
        });
      }
    }

    const winDifference =
      current.wins - lastSeason.wins;

    if (
      Math.abs(winDifference) >=
        SEASON_COMPARISON_POLICY
          .notableWinDifference
    ) {

      const key =
        `season-record-change:${managerId}`;

      storylines.push({
        id:
          `${key}:${context.season}:` +
          `${context.week}`,
        category: "season-history",
        managerIds: [managerId],
        season: context.season,
        week: context.week,
        fact:
          `${managerId} is ${record(current)} ` +
          `through Week ${context.week}, ` +
          `compared with ${record(lastSeason)} ` +
          `at the same point last season.`,
        evidence,
        importance: 80,
        storylineKey: key,
      });
    }
  }

  return storylines;
}
