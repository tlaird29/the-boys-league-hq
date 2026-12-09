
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

function recentlyUsed(
  storyline: HistoricalStoryline,
  context: NewsletterMatchupContext,
  history: readonly NewsletterStorylineHistory[]
): boolean {

  return history.some(entry => {

    if (
      entry.storylineKey !==
        storyline.storylineKey ||
      entry.season !== context.season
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

  const recencyBonus =
    storyline.season === context.season
      ? 12
      : Math.max(
          0,
          8 - (
            context.season - storyline.season
          ) * 2
        );

  return (
    storyline.importance +
    CATEGORY_WEIGHTS[storyline.category] +
    matchupBonus +
    recencyBonus
  );
}

export function rankHistoricalStorylines(
  candidates: readonly HistoricalStoryline[],
  context: NewsletterMatchupContext,
  history: readonly NewsletterStorylineHistory[] = []
): HistoricalStoryline[] {

  const verified =
    filterVerifiedHistoricalStorylines(
      candidates,
      context
    );

  const ranked = verified
    .filter(storyline => {

      const newlyBrokenRecord =
        storyline.category === "record-broken" &&
        storyline.season === context.season &&
        storyline.week === context.week;

      return (
        newlyBrokenRecord ||
        !recentlyUsed(
          storyline,
          context,
          history
        )
      );
    })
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

    if (usedKeys.has(storyline.storylineKey)) {
      continue;
    }

    usedKeys.add(storyline.storylineKey);

    selected.push(storyline);

    if (
      selected.length >=
        NEWSLETTER_INTELLIGENCE_POLICY
          .maximumStorylinesPerMatchup
    ) {
      break;
    }
  }

  return selected;
}
