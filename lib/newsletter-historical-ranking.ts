
import {
  NEWSLETTER_INTELLIGENCE_POLICY,
  type HistoricalStoryline,
  type HistoricalStorylineCategory,
  type NewsletterMatchupContext,
  type NewsletterStorylineHistory,
} from "./newsletter-historical-intelligence";

import {
  filterVerifiedHistoricalStorylines,
} from "./newsletter-historical-evidence";

import type {
  NewsletterEvidenceRegistry,
} from "./newsletter-evidence-registry";

const CATEGORY_WEIGHTS:
  Record<HistoricalStorylineCategory, number> = {

    "rivalry": 18,
    "head-to-head": 16,
    "winning-streak": 14,
    "losing-streak": 14,
    "record-broken": 30,
    "record-approaching": 20,
    "career-milestone": 24,
    "championship-history": 14,
    "championship-rematch": 24,
    "championship-drought": 16,
    "trophy-history": 12,
    "season-history": 8,
    "trade-impact": 18,
    "playoff-implications": 24,
    "weekly-history": 8,
    "league-lore": 6,
  };

export type NewsletterRankingOptions = {
  registry?: NewsletterEvidenceRegistry;
  maximumCandidates?: number;
};

export function isNewlyBrokenRecord(
  storyline: HistoricalStoryline,
  context: NewsletterMatchupContext
): boolean {

  return (
    storyline.category === "record-broken" &&
    storyline.season === context.season &&
    storyline.week === context.week
  );
}

function recentlyUsed(
  storyline: HistoricalStoryline,
  context: NewsletterMatchupContext,
  history: readonly NewsletterStorylineHistory[]
): boolean {

  return history.some(entry => {

    if (
      entry.storylineKey !==
        storyline.storylineKey ||
      entry.season !== context.season ||
      !Number.isInteger(entry.week) ||
      entry.week < 1 ||
      entry.week > 18
    ) {
      return false;
    }

    const difference =
      context.week - entry.week;

    return (
      difference >= 0 &&
      difference <
        NEWSLETTER_INTELLIGENCE_POLICY
          .repetitionCooldownWeeks
    );
  });
}

export function scoreHistoricalStoryline(
  storyline: HistoricalStoryline,
  context: NewsletterMatchupContext
): number {

  const matchingManagers =
    storyline.managerIds.filter(
      managerId =>
        context.managerIds.includes(managerId)
    ).length;

  const matchupBonus =
    matchingManagers >= 2 ? 25 : 10;

  const currentWeek =
    storyline.season === context.season &&
    storyline.week === context.week;

  const recencyBonus =
    currentWeek
      ? 16
      : storyline.season === context.season
        ? Math.max(
            0,
            12 -
              (
                context.week -
                (storyline.week ?? context.week)
              ) * 2
          )
        : Math.max(
            0,
            8 -
              (
                context.season -
                storyline.season
              ) * 2
          );

  const recordBonus =
    isNewlyBrokenRecord(storyline, context)
      ? 10
      : 0;

  return (
    storyline.importance +
    CATEGORY_WEIGHTS[storyline.category] +
    matchupBonus +
    recencyBonus +
    recordBonus
  );
}

export function rankHistoricalStorylines(
  candidates: readonly HistoricalStoryline[],
  context: NewsletterMatchupContext,
  history: readonly NewsletterStorylineHistory[] = [],
  options: NewsletterRankingOptions = {}
): HistoricalStoryline[] {

  const maximum =
    options.maximumCandidates ??
    NEWSLETTER_INTELLIGENCE_POLICY
      .maximumStorylinesPerMatchup;

  if (
    !Number.isSafeInteger(maximum) ||
    maximum < 1
  ) {
    return [];
  }

  const verified =
    filterVerifiedHistoricalStorylines(
      candidates,
      context,
      options.registry
    );

  const ranked = verified

    .filter(storyline =>

      isNewlyBrokenRecord(
        storyline,
        context
      ) ||

      !recentlyUsed(
        storyline,
        context,
        history
      )

    )

    .filter(storyline =>
      scoreHistoricalStoryline(
        storyline,
        context
      ) >= 65
    )

    .sort((a, b) =>
      scoreHistoricalStoryline(b, context) -
      scoreHistoricalStoryline(a, context) ||
      a.id.localeCompare(b.id)
    );

  const selected: HistoricalStoryline[] = [];

  const usedKeys = new Set<string>();

  for (const storyline of ranked) {

    if (
      usedKeys.has(
        storyline.storylineKey
      )
    ) {
      continue;
    }

    usedKeys.add(
      storyline.storylineKey
    );

    selected.push(storyline);

    if (
      selected.length >= maximum
    ) {
      break;
    }
  }

  return selected;
}
