
export const HISTORICAL_STORYLINE_CATEGORIES = [
  "rivalry",
  "head-to-head",
  "winning-streak",
  "losing-streak",
  "record-broken",
  "record-approaching",
  "career-milestone",
  "championship-history",
  "championship-rematch",
  "championship-drought",
  "trophy-history",
  "season-history",
  "trade-impact",
  "playoff-implications",
  "weekly-history",
  "league-lore",
] as const;

export type HistoricalStorylineCategory =
  typeof HISTORICAL_STORYLINE_CATEGORIES[number];

export type HistoricalStoryline = {
  id: string;
  category: HistoricalStorylineCategory;
  managerIds: readonly string[];
  season: number;
  week?: number;
  fact: string;
  evidence: {
    source: string;
    recordId: string;
    revision: number;
    verified: boolean;
  };
  importance: number;
  storylineKey: string;
};

export type NewsletterMatchupContext = {
  matchupId: string;
  managerIds: readonly string[];
  season: number;
  week: number;
};

export type NewsletterStorylineHistory = {
  storylineKey: string;
  season: number;
  week: number;
};

export const NEWSLETTER_INTELLIGENCE_POLICY =
  Object.freeze({
    minimumSeason: 2020,
    maximumStorylinesPerMatchup: 2,
    maximumStorylinesPerNewsletter: 8,
    repetitionCooldownWeeks: 4,
    requireVerifiedEvidence: true,
    allowInventedStatistics: false,
    forceHistoricalReferences: false,
    productionEnabled: false,
  });

export function isHistoricalStorylineCategory(
  value: unknown
): value is HistoricalStorylineCategory {

  return HISTORICAL_STORYLINE_CATEGORIES.some(
    category => category === value
  );
}
