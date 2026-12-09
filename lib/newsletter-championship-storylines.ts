
import {
  isActiveManager,
} from "./league-managers";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

export type NewsletterChampionshipRecord = {
  id: string;
  season: number;
  championManagerId: string;
  runnerUpManagerId: string;
  verified: boolean;
  revision: number;
};

export type NewsletterChampionshipHistory = {
  throughSeason: number;
  coverageVerified: boolean;
  championships:
    readonly NewsletterChampionshipRecord[];
};

export function buildChampionshipStorylines(
  history: NewsletterChampionshipHistory,
  context: NewsletterMatchupContext
): HistoricalStoryline[] {

  if (
    history.coverageVerified !== true ||
    history.throughSeason !== context.season - 1 ||
    history.throughSeason < 2020
  ) {
    return [];
  }

  const championships =
    [...history.championships].sort(
      (a, b) => a.season - b.season
    );

  const expectedCount =
    history.throughSeason - 2020 + 1;

  if (championships.length !== expectedCount) {
    return [];
  }

  const ids = new Set<string>();

  for (
    let index = 0;
    index < championships.length;
    index++
  ) {

    const record = championships[index];

    if (
      record.season !== 2020 + index ||
      record.verified !== true ||
      !record.id.trim() ||
      ids.has(record.id) ||
      !record.championManagerId.trim() ||
      !record.runnerUpManagerId.trim() ||
      record.championManagerId ===
        record.runnerUpManagerId ||
      !Number.isSafeInteger(record.revision) ||
      record.revision < 1
    ) {
      return [];
    }

    ids.add(record.id);
  }

  const latest =
    championships[championships.length - 1];

  const storylines: HistoricalStoryline[] = [];

  for (const managerId of context.managerIds) {

    if (!isActiveManager(managerId)) {
      continue;
    }

    const titles =
      championships.filter(record =>
        record.championManagerId === managerId
      );

    const lastTitle =
      titles[titles.length - 1];

    if (titles.length >= 2 && lastTitle) {

      storylines.push({
        id: `titles:${managerId}`,
        category: "championship-history",
        managerIds: [managerId],
        season: lastTitle.season,
        fact:
          `${managerId} has ${titles.length} verified ` +
          `league championships through ` +
          `${history.throughSeason}. Championship ` +
          `seasons: ${titles.map(
            record => record.season
          ).join(", ")}.`,
        evidence: {
          source: "championship-rafters",
          recordId: lastTitle.id,
          revision: lastTitle.revision,
          verified: true,
        },
        importance: 45,
        storylineKey: `titles:${managerId}`,
      });
    }

    if (lastTitle) {

      const drought =
        history.throughSeason -
        lastTitle.season;

      if (drought >= 3) {

        storylines.push({
          id: `title-drought:${managerId}`,
          category: "championship-drought",
          managerIds: [managerId],
          season: history.throughSeason,
          fact:
            `${managerId} has gone ${drought} ` +
            `completed league seasons without another ` +
            `championship since winning in ` +
            `${lastTitle.season}.`,
          evidence: {
            source: "championship-rafters",
            recordId: latest.id,
            revision: latest.revision,
            verified: true,
          },
          importance:
            Math.min(85, 45 + drought * 5),
          storylineKey:
            `title-drought:${managerId}`,
        });
      }
    }
  }

  return storylines;
}
