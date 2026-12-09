
import {
  isActiveManager,
} from "./league-managers";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

export type NewsletterWeeklyTrophy = {
  id: string;
  season: number;
  week: number;
  managerId: string;
  trophyType: "goat" | "bum";
  phase:
    | "regular-season"
    | "championship-playoffs";
  score: number;
  verified: boolean;
  revision: number;
};

export type NewsletterTrophyHistory = {
  coverageVerified: boolean;
  trophies: readonly NewsletterWeeklyTrophy[];
};

export const NEWSLETTER_TROPHY_POLICY =
  Object.freeze({
    milestoneInterval: 5,
    minimumConsecutiveAwards: 3,
  });

export function buildTrophyStorylines(
  history: NewsletterTrophyHistory,
  context: NewsletterMatchupContext
): HistoricalStoryline[] {

  if (history.coverageVerified !== true) {
    return [];
  }

  const ids = new Set<string>();

  const keys = new Set<string>();

  const eligible: NewsletterWeeklyTrophy[] = [];

  for (const trophy of history.trophies) {

    if (
      !trophy.id.trim() ||
      ids.has(trophy.id) ||
      !Number.isInteger(trophy.season) ||
      trophy.season < 2020 ||
      !Number.isInteger(trophy.week) ||
      trophy.week < 1 ||
      trophy.week > 18 ||
      !Number.isFinite(trophy.score) ||
      !Number.isSafeInteger(trophy.revision) ||
      trophy.revision < 1 ||
      trophy.verified !== true ||
      (
        trophy.trophyType !== "goat" &&
        trophy.trophyType !== "bum"
      ) ||
      (
        trophy.phase !== "regular-season" &&
        trophy.phase !== "championship-playoffs"
      )
    ) {
      return [];
    }

    ids.add(trophy.id);

    const key =
      `${trophy.season}:${trophy.week}:` +
      `${trophy.managerId}:${trophy.trophyType}`;

    if (keys.has(key)) {
      return [];
    }

    keys.add(key);

    if (
      trophy.season < context.season ||
      (
        trophy.season === context.season &&
        trophy.week <= context.week
      )
    ) {
      eligible.push(trophy);
    }
  }

  const storylines: HistoricalStoryline[] = [];

  const current = eligible.filter(trophy =>
    trophy.season === context.season &&
    trophy.week === context.week &&
    context.managerIds.includes(
      trophy.managerId
    ) &&
    isActiveManager(trophy.managerId)
  );

  for (const trophy of current) {

    const matching = eligible.filter(entry =>
      entry.managerId === trophy.managerId &&
      entry.trophyType === trophy.trophyType &&
      entry.phase === trophy.phase
    );

    const total = matching.length;

    const label =
      trophy.trophyType.toUpperCase();

    const baseKey =
      `weekly-trophy:${trophy.managerId}:` +
      `${trophy.trophyType}:${trophy.phase}`;

    const evidence = {
      source: "verified-weekly-trophy-history",
      recordId: trophy.id,
      revision: trophy.revision,
      verified: true,
    };

    if (
      total >=
        NEWSLETTER_TROPHY_POLICY.milestoneInterval &&
      total %
        NEWSLETTER_TROPHY_POLICY.milestoneInterval
        === 0
    ) {

      storylines.push({
        id: `${baseKey}:milestone:${total}`,
        category: "trophy-history",
        managerIds: [trophy.managerId],
        season: context.season,
        week: context.week,
        fact:
          `${trophy.managerId} collected career ` +
          `${trophy.phase} ${label} trophy ` +
          `number ${total} this week.`,
        evidence,
        importance: 90,
        storylineKey:
          `${baseKey}:milestone:${total}`,
      });
    }

    const weeks = new Set(
      matching
        .filter(entry =>
          entry.season === context.season
        )
        .map(entry => entry.week)
    );

    let streak = 0;

    for (
      let week = context.week;
      week >= 1 && weeks.has(week);
      week--
    ) {
      streak += 1;
    }

    if (
      streak >=
        NEWSLETTER_TROPHY_POLICY
          .minimumConsecutiveAwards
    ) {

      storylines.push({
        id:
          `${baseKey}:streak:` +
          `${context.season}:${context.week}`,
        category: "trophy-history",
        managerIds: [trophy.managerId],
        season: context.season,
        week: context.week,
        fact:
          `${trophy.managerId} has earned ` +
          `${streak} consecutive weekly ${label} ` +
          `trophies during the ${trophy.phase}.`,
        evidence,
        importance:
          Math.min(95, 65 + streak * 5),
        storylineKey: `${baseKey}:streak`,
      });
    }
  }

  return storylines;
}
