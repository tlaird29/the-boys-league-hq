
import {
  isActiveManager,
} from "./league-managers";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

export type HistoricalNewsletterGame = {
  id: string;
  season: number;
  week: number;
  managerA: string;
  managerB: string;
  scoreA: number;
  scoreB: number;
  phase:
    | "regular-season"
    | "championship-playoffs"
    | "championship"
    | "consolation";
  final: boolean;
  verified: boolean;
  revision: number;
};

export function isEligibleHistoricalGame(
  game: HistoricalNewsletterGame,
  context: NewsletterMatchupContext
): boolean {

  return (
    typeof game.id === "string" &&
    game.id.trim().length > 0 &&
    Number.isInteger(game.season) &&
    game.season >= 2020 &&
    Number.isInteger(game.week) &&
    game.week >= 1 &&
    game.week <= 18 &&
    (
      game.season < context.season ||
      (
        game.season === context.season &&
        game.week < context.week
      )
    ) &&
    game.managerA !== game.managerB &&
    typeof game.managerA === "string" &&
    game.managerA.trim().length > 0 &&
    typeof game.managerB === "string" &&
    game.managerB.trim().length > 0 &&
    Number.isFinite(game.scoreA) &&
    Number.isFinite(game.scoreB) &&
    (
      game.phase === "regular-season" ||
      game.phase === "championship-playoffs" ||
      game.phase === "championship"
    ) &&
    game.final === true &&
    game.verified === true &&
    Number.isSafeInteger(game.revision) &&
    game.revision > 0
  );
}

export function getEligibleHistoricalGames(
  games: readonly HistoricalNewsletterGame[],
  context: NewsletterMatchupContext
): HistoricalNewsletterGame[] {

  const counts = new Map<string, number>();

  for (const game of games) {
    counts.set(
      game.id,
      (counts.get(game.id) ?? 0) + 1
    );
  }

  const eligible = games.filter(game =>
    counts.get(game.id) === 1 &&
    isEligibleHistoricalGame(game, context)
  );

  const appearances = new Map<string, number>();

  for (const game of eligible) {

    for (
      const managerId of [
        game.managerA,
        game.managerB,
      ]
    ) {

      const key =
        `${game.season}:${game.week}:${managerId}`;

      appearances.set(
        key,
        (appearances.get(key) ?? 0) + 1
      );
    }
  }

  return eligible
    .filter(game =>
      [
        game.managerA,
        game.managerB,
      ].every(managerId =>
        appearances.get(
          `${game.season}:${game.week}:${managerId}`
        ) === 1
      )
    )
    .sort((a, b) =>
      a.season - b.season ||
      a.week - b.week ||
      a.id.localeCompare(b.id)
    );
}

export function getHistoricalGameWinner(
  game: HistoricalNewsletterGame
): string | null {

  if (game.scoreA === game.scoreB) {
    return null;
  }

  return game.scoreA > game.scoreB
    ? game.managerA
    : game.managerB;
}

export function buildHistoricalMatchupStorylines(
  games: readonly HistoricalNewsletterGame[],
  context: NewsletterMatchupContext
): HistoricalStoryline[] {

  if (
    context.managerIds.length !== 2 ||
    !context.managerIds.every(isActiveManager)
  ) {
    return [];
  }

  const [managerA, managerB] =
    [...context.managerIds].sort();

  if (managerA === managerB) {
    return [];
  }

  const meetings =
    getEligibleHistoricalGames(games, context)
      .filter(game =>
        (
          game.managerA === managerA &&
          game.managerB === managerB
        ) ||
        (
          game.managerA === managerB &&
          game.managerB === managerA
        )
      );

  if (meetings.length === 0) {
    return [];
  }

  const latest =
    meetings[meetings.length - 1];

  const rivalryKey =
    `${managerA}:${managerB}`;

  const storylines: HistoricalStoryline[] = [];

  let winsA = 0;
  let winsB = 0;
  let ties = 0;

  for (const game of meetings) {

    const winner =
      getHistoricalGameWinner(game);

    if (winner === managerA) {
      winsA += 1;
    } else if (winner === managerB) {
      winsB += 1;
    } else {
      ties += 1;
    }
  }

  if (meetings.length >= 3) {

    storylines.push({
      id: `h2h:${rivalryKey}`,
      category: "head-to-head",
      managerIds: [managerA, managerB],
      season: latest.season,
      week: latest.week,
      fact:
        `Across ${meetings.length} supplied verified ` +
        `prior meetings, ${managerA} has ${winsA} wins, ` +
        `${managerB} has ${winsB} wins, ` +
        `with ${ties} ties. Regular-season and ` +
        `championship-playoff games are included.`,
      evidence: {
        source: "historical-matchup-results",
        recordId: latest.id,
        revision: latest.revision,
        verified: true,
      },
      importance:
        Math.min(80, 35 + meetings.length * 3),
      storylineKey: `h2h:${rivalryKey}`,
    });
  }

  const latestWinner =
    getHistoricalGameWinner(latest);

  let streak = 0;

  if (latestWinner) {

    for (
      let index = meetings.length - 1;
      index >= 0;
      index--
    ) {

      if (
        getHistoricalGameWinner(
          meetings[index]
        ) !== latestWinner
      ) {
        break;
      }

      streak += 1;
    }
  }

  if (latestWinner && streak >= 3) {

    const opponent =
      latestWinner === managerA
        ? managerB
        : managerA;

    storylines.push({
      id: `rivalry-streak:${rivalryKey}`,
      category: "rivalry",
      managerIds: [managerA, managerB],
      season: latest.season,
      week: latest.week,
      fact:
        `${latestWinner} won the last ${streak} ` +
        `supplied verified meetings against ${opponent} ` +
        `before the current matchup.`,
      evidence: {
        source: "historical-matchup-results",
        recordId: latest.id,
        revision: latest.revision,
        verified: true,
      },
      importance:
        Math.min(95, 50 + streak * 5),
      storylineKey:
        `rivalry-streak:${rivalryKey}`,
    });
  }

  const championship = [...meetings]
    .reverse()
    .find(game =>
      game.phase === "championship"
    );

  if (championship) {

    const winner =
      getHistoricalGameWinner(championship);

    if (winner) {

      storylines.push({
        id: `championship-rematch:${rivalryKey}`,
        category: "championship-rematch",
        managerIds: [managerA, managerB],
        season: championship.season,
        week: championship.week,
        fact:
          `These managers previously met in the ` +
          `${championship.season} championship, ` +
          `where ${winner} recorded the higher score.`,
        evidence: {
          source: "historical-matchup-results",
          recordId: championship.id,
          revision: championship.revision,
          verified: true,
        },
        importance: 85,
        storylineKey:
          `championship-rematch:${rivalryKey}`,
      });
    }
  }

  return storylines;
}
