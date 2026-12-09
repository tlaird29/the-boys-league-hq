
import {
  isActiveManager,
} from "./league-managers";

import type {
  HistoricalStoryline,
  NewsletterMatchupContext,
} from "./newsletter-historical-intelligence";

export type NewsletterLoreCategory =
  | "family-rivalry"
  | "roommate-rivalry"
  | "commissioner-role"
  | "league-tradition"
  | "approved-inside-joke";

export type NewsletterLoreEntry = {
  id: string;
  category: NewsletterLoreCategory;
  managerIds: readonly string[];
  fact: string;
  approved: boolean;
  active: boolean;
  revision: number;
  effectiveSeason: number;
  effectiveWeek: number;
  expiresAfterSeason?: number;
};

const LORE_CATEGORIES:
  readonly NewsletterLoreCategory[] = [
    "family-rivalry",
    "roommate-rivalry",
    "commissioner-role",
    "league-tradition",
    "approved-inside-joke",
  ];

export const NEWSLETTER_LORE_POLICY =
  Object.freeze({
    maximumCandidatesPerMatchup: 1,
    forceReferences: false,
    requireApprovedLore: true,
    allowInventedPersonalDetails: false,
  });

export function buildLeagueLoreStorylines(
  entries: readonly NewsletterLoreEntry[],
  context: NewsletterMatchupContext
): HistoricalStoryline[] {

  if (
    context.managerIds.length !== 2 ||
    new Set(context.managerIds).size !== 2 ||
    !context.managerIds.every(isActiveManager)
  ) {
    return [];
  }

  const counts = new Map<string, number>();

  for (const entry of entries) {

    counts.set(
      entry.id,
      (counts.get(entry.id) ?? 0) + 1
    );
  }

  const candidates: HistoricalStoryline[] = [];

  for (const entry of entries) {

    if (
      !entry.id.trim() ||
      entry.id.length > 120 ||
      counts.get(entry.id) !== 1 ||
      !LORE_CATEGORIES.includes(
        entry.category
      ) ||
      entry.approved !== true ||
      entry.active !== true ||
      !entry.fact.trim() ||
      entry.fact.length > 300 ||
      !Number.isSafeInteger(entry.revision) ||
      entry.revision < 1 ||
      !Number.isInteger(entry.effectiveSeason) ||
      entry.effectiveSeason < 2020 ||
      entry.effectiveSeason > context.season ||
      !Number.isInteger(entry.effectiveWeek) ||
      entry.effectiveWeek < 1 ||
      entry.effectiveWeek > 18 ||
      (
        entry.effectiveSeason === context.season &&
        entry.effectiveWeek > context.week
      ) ||
      (
        entry.expiresAfterSeason !== undefined &&
        (
          !Number.isInteger(
            entry.expiresAfterSeason
          ) ||
          entry.expiresAfterSeason <
            context.season
        )
      ) ||
      entry.managerIds.length === 0 ||
      new Set(entry.managerIds).size !==
        entry.managerIds.length ||
      !entry.managerIds.every(isActiveManager)
    ) {
      continue;
    }

    const matchingManagers =
      entry.managerIds.filter(managerId =>
        context.managerIds.includes(managerId)
      );

    const relationship =
      entry.category === "family-rivalry" ||
      entry.category === "roommate-rivalry";

    if (relationship) {

      if (matchingManagers.length !== 2) {
        continue;
      }

    } else if (
      matchingManagers.length === 0
    ) {
      continue;
    }

    const key = `league-lore:${entry.id}`;

    candidates.push({
      id: key,
      category: "league-lore",
      managerIds: matchingManagers,
      season: entry.effectiveSeason,
      week: entry.effectiveWeek,
      fact:
        `Commissioner-approved league context: ` +
        entry.fact,
      evidence: {
        source: "approved-league-lore",
        recordId: entry.id,
        revision: entry.revision,
        verified: true,
      },
      importance:
        relationship ? 55 : 40,
      storylineKey: key,
    });
  }

  return candidates
    .sort(
      (a, b) =>
        b.importance - a.importance ||
        a.id.localeCompare(b.id)
    )
    .slice(
      0,
      NEWSLETTER_LORE_POLICY
        .maximumCandidatesPerMatchup
    );
}
