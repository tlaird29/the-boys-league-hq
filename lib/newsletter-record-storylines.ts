
import {
  isActiveManager,
} from "./league-managers";

import {
  getEligibleHistoricalGames,
  type HistoricalNewsletterGame,
} from "./newsletter-historical-matchups";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

export const NEWSLETTER_RECORD_POLICY =
  Object.freeze({
    approachingRecordPercentage: 0.95,
  });

export function buildRecordStorylines(
  historicalGames: readonly HistoricalNewsletterGame[],
  currentGames: readonly HistoricalNewsletterGame[],
  context: NewsletterMatchupContext,
  coverageVerified: boolean
): HistoricalStoryline[] {

  if (coverageVerified !== true) {
    return [];
  }

  const previous =
    getEligibleHistoricalGames(
      historicalGames,
      context
    );

  const current =
    getEligibleHistoricalGames(
      currentGames.filter(game =>
        game.season === context.season &&
        game.week === context.week
      ),
      {
        ...context,
        week: context.week + 1,
      }
    );

  if (!previous.length || !current.length) {
    return [];
  }

  const storylines: HistoricalStoryline[] = [];

  const phases = [
    "regular-season",
    "championship-playoffs",
  ] as const;

  for (const phase of phases) {

    const matchesPhase = (
      game: HistoricalNewsletterGame
    ) =>
      phase === "regular-season"
        ? game.phase === "regular-season"
        : (
            game.phase === "championship-playoffs" ||
            game.phase === "championship"
          );

    const priorScores = previous
      .filter(matchesPhase)
      .flatMap(game => [
        game.scoreA,
        game.scoreB,
      ]);

    if (!priorScores.length) {
      continue;
    }

    const previousRecord =
      Math.max(...priorScores);

    if (previousRecord <= 0) {
      continue;
    }

    const scores = current
      .filter(matchesPhase)
      .flatMap(game => [
        {
          managerId: game.managerA,
          score: game.scoreA,
          game,
        },
        {
          managerId: game.managerB,
          score: game.scoreB,
          game,
        },
      ]);

    if (!scores.length) {
      continue;
    }

    const weeklyMaximum =
      Math.max(
        ...scores.map(entry => entry.score)
      );

    for (const entry of scores) {

      if (
        !isActiveManager(entry.managerId) ||
        !context.managerIds.includes(
          entry.managerId
        )
      ) {
        continue;
      }

      const broken =
        entry.score > previousRecord &&
        entry.score === weeklyMaximum;

      const tied =
        entry.score === previousRecord &&
        weeklyMaximum === previousRecord;

      const approaching =
        weeklyMaximum < previousRecord &&
        entry.score >=
          previousRecord *
          NEWSLETTER_RECORD_POLICY
            .approachingRecordPercentage;

      if (!broken && !tied && !approaching) {
        continue;
      }

      const key =
        `scoring-record:${phase}:` +
        `${entry.managerId}`;

      const score =
        Number(entry.score.toFixed(2));

      const record =
        Number(previousRecord.toFixed(2));

      const difference =
        Number(
          (previousRecord - entry.score)
            .toFixed(2)
        );

      const shared =
        scores.filter(
          candidate =>
            candidate.score === weeklyMaximum
        ).length > 1;

      const fact = broken
        ? `${entry.managerId} scored ${score} ` +
          `points, ${shared ? "sharing" : "setting"} ` +
          `a new verified ${phase} single-game ` +
          `scoring record. Previous record: ${record}.`
        : tied
          ? `${entry.managerId} tied the verified ` +
            `${phase} single-game scoring record ` +
            `with ${score} points.`
          : `${entry.managerId} scored ${score} ` +
            `points, finishing ${difference} points ` +
            `short of the verified ${phase} ` +
            `single-game scoring record of ${record}.`;

      storylines.push({
        id:
          `${key}:${context.season}:` +
          `${context.week}`,
        category:
          broken
            ? "record-broken"
            : "record-approaching",
        managerIds: [entry.managerId],
        season: context.season,
        week: context.week,
        fact,
        evidence: {
          source: "verified-scoring-history",
          recordId: entry.game.id,
          revision: entry.game.revision,
          verified: true,
        },
        importance:
          broken ? 100 : tied ? 95 : 70,
        storylineKey: key,
      });
    }
  }

  return storylines;
}
