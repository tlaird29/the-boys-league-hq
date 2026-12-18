import {
  isActiveManager,
  LEAGUE_START_YEAR,
} from "./league-managers";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

import type {
  NewsletterEvidenceRecord,
} from "./newsletter-evidence-registry";

import {
  validateNewsletterMatchupContext,
} from "./newsletter-historical-evidence";

export const PUBLISHED_NEWSLETTER_HISTORY_POLICY =
  Object.freeze({
    version: "1.0.0",
    minimumMeetings: 3,
    minimumChampionshipDrought: 3,
    completedSeasonsOnly: true,
    commissionerApprovedSourceRequired: true,
    historicalBackfillEnabled: false,
    additionalYahooRequests: false,
  });

export type PublishedCareerPair = {
  managerA: string;
  managerB: string;
  winsA: number;
  winsB: number;
  ties: number;
  games: number;
};

export type PublishedCareerChampion = {
  season: number;
  managerId: string;
};

export type PublishedNewsletterHistory = {
  throughSeason: number;
  revision: number;
  fingerprint: string;
  pairs: readonly PublishedCareerPair[];
  champions: readonly PublishedCareerChampion[];
};

function count(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

export function validPublishedNewsletterHistory(
  history: PublishedNewsletterHistory,
  currentSeason: number
): boolean {
  try {
    if (
      !history ||
      !Number.isInteger(currentSeason) ||
      currentSeason <= LEAGUE_START_YEAR ||
      currentSeason > 2100 ||
      history.throughSeason !== currentSeason - 1 ||
      !Number.isSafeInteger(history.revision) ||
      history.revision < 1 ||
      !/^[a-f0-9]{64}$/.test(history.fingerprint) ||
      !Array.isArray(history.pairs) ||
      !Array.isArray(history.champions) ||
      history.pairs.length > 45 ||
      history.champions.length !==
        currentSeason - LEAGUE_START_YEAR
    ) {
      return false;
    }

    const pairKeys = new Set<string>();

    for (const pair of history.pairs) {
      if (
        !isActiveManager(pair.managerA) ||
        !isActiveManager(pair.managerB) ||
        pair.managerA >= pair.managerB ||
        !count(pair.winsA) ||
        !count(pair.winsB) ||
        !count(pair.ties) ||
        !count(pair.games) ||
        pair.games === 0 ||
        pair.games !==
          pair.winsA + pair.winsB + pair.ties
      ) {
        return false;
      }

      const key =
        `${pair.managerA}:${pair.managerB}`;

      if (pairKeys.has(key)) {
        return false;
      }

      pairKeys.add(key);
    }

    const seasons = new Set<number>();

    for (const champion of history.champions) {
      if (
        !Number.isInteger(champion.season) ||
        champion.season < LEAGUE_START_YEAR ||
        champion.season > history.throughSeason ||
        seasons.has(champion.season) ||
        typeof champion.managerId !== "string" ||
        !champion.managerId.trim()
      ) {
        return false;
      }

      seasons.add(champion.season);
    }

    return true;
  } catch {
    return false;
  }
}

export function buildPublishedCareerStorylines(
  history: PublishedNewsletterHistory,
  context: NewsletterMatchupContext
): HistoricalStoryline[] {
  if (
    !validateNewsletterMatchupContext(context) ||
    !validPublishedNewsletterHistory(
      history,
      context.season
    )
  ) {
    return [];
  }

  const stories: HistoricalStoryline[] = [];

  const [managerA, managerB] =
    [...context.managerIds].sort();

  const pair = history.pairs.find(
    entry =>
      entry.managerA === managerA &&
      entry.managerB === managerB
  );

  const revision = history.revision;

  const throughSeason = history.throughSeason;

  function evidence(recordId: string) {
    return {
      source: "published-career-records",
      recordId,
      revision,
      verified: true,
    };
  }

  if (
    pair &&
    pair.games >=
      PUBLISHED_NEWSLETTER_HISTORY_POLICY
        .minimumMeetings
  ) {
    const key =
      `published-h2h:${managerA}:${managerB}`;

    stories.push({
      id: key,
      category: "head-to-head",
      managerIds: [managerA, managerB],
      season: throughSeason,

      fact:
        `Across ${pair.games} verified meetings ` +
        `from completed seasons through ` +
        `${throughSeason}, ${managerA} recorded ` +
        `${pair.winsA} wins and ${managerB} ` +
        `recorded ${pair.winsB} wins, with ` +
        `${pair.ties} ties. Official regular-season ` +
        `and championship-bracket games are included. ` +
        `The current season is excluded.`,

      importance:
        Math.min(85, 40 + pair.games * 2),

      storylineKey: key,

      evidence: evidence(key),
    });
  }

  for (const managerId of context.managerIds) {
    const titles =
      history.champions
        .filter(
          entry => entry.managerId === managerId
        )
        .map(entry => entry.season)
        .sort((a, b) => a - b);

    if (titles.length >= 2) {
      const key =
        `published-titles:${managerId}`;

      stories.push({
        id: key,
        category: "championship-history",
        managerIds: [managerId],
        season: throughSeason,

        fact:
          `${managerId} won ${titles.length} ` +
          `verified league championships through ` +
          `${throughSeason}. Championship seasons: ` +
          `${titles.join(", ")}.`,

        evidence: evidence(key),
        importance: 55,
        storylineKey: key,
      });
    }

    const latestTitle = titles.at(-1);

    if (latestTitle !== undefined) {
      const drought =
        throughSeason - latestTitle;

      if (
        drought >=
          PUBLISHED_NEWSLETTER_HISTORY_POLICY
            .minimumChampionshipDrought
      ) {
        const key =
          `published-drought:${managerId}`;

        stories.push({
          id: key,
          category: "championship-drought",
          managerIds: [managerId],
          season: throughSeason,

          fact:
            `${managerId} has gone ${drought} ` +
            `completed seasons without another ` +
            `championship since ${latestTitle}, ` +
            `through ${throughSeason}.`,

          evidence: evidence(key),
          importance:
            Math.min(85, 40 + drought * 5),

          storylineKey: key,
        });
      }
    }
  }

  return stories;
}

export function buildPublishedHistoryEvidence(
  history: PublishedNewsletterHistory,
  contexts: readonly NewsletterMatchupContext[]
): NewsletterEvidenceRecord[] {
  const records =
    new Map<string, NewsletterEvidenceRecord>();

  for (const context of contexts) {
    const candidates =
      buildPublishedCareerStorylines(
        history,
        context
      );

    for (const candidate of candidates) {
      const key = candidate.evidence.recordId;

      records.set(key, {
        source: candidate.evidence.source,
        recordId: key,
        revision: candidate.evidence.revision,
        season: candidate.season,
        verified: true,

        claims: [
          {
            category: candidate.category,
            managerIds: [...candidate.managerIds],
            fact: candidate.fact,
          },
        ],
      });
    }
  }

  return [...records.values()];
}