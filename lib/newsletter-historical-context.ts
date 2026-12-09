
import type {
  HistoricalPermissions,
} from "./historical-access-policy";

import {
  NEWSLETTER_INTELLIGENCE_POLICY,
  type HistoricalStoryline,
  type NewsletterMatchupContext,
  type NewsletterStorylineHistory,
} from "./newsletter-historical-intelligence";

import {
  rankHistoricalStorylines,
  scoreHistoricalStoryline,
} from "./newsletter-historical-ranking";

export type HistoricalNewsletterContextInput = {
  permissions: HistoricalPermissions;
  mode: "fictional" | "production";
  matchups: readonly NewsletterMatchupContext[];
  candidates: readonly HistoricalStoryline[];
  history?: readonly NewsletterStorylineHistory[];
};

export type HistoricalNewsletterContextResult = {
  status: "blocked" | "ready" | "empty";
  matchups: {
    matchupId: string;
    storylines: HistoricalStoryline[];
  }[];
  selectedStorylineCount: number;
  editorialInstructions: string[];
};

const EDITORIAL_INSTRUCTIONS = [
  "Use historical facts only when relevant to the current matchup.",
  "Do not invent records, statistics, streaks, trades or awards.",
  "Preserve the exact meaning and scope of verified facts.",
  "Do not force a historical reference into every matchup.",
  "Use fresh jokes and transitions rather than repeating prior storylines.",
  "Keep the article continuous without individual matchup headlines.",
  "Distinguish regular-season results from championship-playoff results.",
  "Exclude consolation games from championship-playoff records.",
  "Use historical references to strengthen current-week analysis.",
];

export function buildHistoricalNewsletterContext(
  input: HistoricalNewsletterContextInput
): HistoricalNewsletterContextResult {

  const permissions = input.permissions;

  const productionAllowed =
    NEWSLETTER_INTELLIGENCE_POLICY.productionEnabled &&
    permissions.personalRetrieval &&
    permissions.historicalRetention &&
    permissions.calculatedStatisticsRetention &&
    permissions.aiProcessing &&
    permissions.leaguePublication &&
    permissions.newsletterDelivery;

  if (
    input.mode !== "fictional" &&
    (
      input.mode !== "production" ||
      !productionAllowed
    )
  ) {
    return {
      status: "blocked",
      matchups: [],
      selectedStorylineCount: 0,
      editorialInstructions: [],
    };
  }

  const matchupIds = new Set<string>();

  const matchups = input.matchups.filter(
    matchup => {

      if (
        !matchup.matchupId ||
        matchupIds.has(matchup.matchupId) ||
        !Number.isInteger(matchup.season) ||
        matchup.season < 2020 ||
        matchup.season > 2100 ||
        !Number.isInteger(matchup.week) ||
        matchup.week < 1 ||
        matchup.week > 18 ||
        matchup.managerIds.length !== 2 ||
        new Set(matchup.managerIds).size !== 2
      ) {
        return false;
      }

      matchupIds.add(matchup.matchupId);

      return true;
    }
  );

  const ranked = matchups.flatMap(
    matchup =>
      rankHistoricalStorylines(
        input.candidates,
        matchup,
        input.history ?? []
      ).map(storyline => ({
        matchup,
        storyline,
        score: scoreHistoricalStoryline(
          storyline,
          matchup
        ),
      }))
  );

  ranked.sort((a, b) =>
    b.score - a.score ||
    a.storyline.id.localeCompare(
      b.storyline.id
    ) ||
    a.matchup.matchupId.localeCompare(
      b.matchup.matchupId
    )
  );

  const selected =
    new Map<string, HistoricalStoryline[]>();

  const usedKeys = new Set<string>();

  let selectedStorylineCount = 0;

  for (const entry of ranked) {

    if (
      selectedStorylineCount >=
        NEWSLETTER_INTELLIGENCE_POLICY
          .maximumStorylinesPerNewsletter
    ) {
      break;
    }

    if (
      usedKeys.has(
        entry.storyline.storylineKey
      )
    ) {
      continue;
    }

    const group =
      selected.get(
        entry.matchup.matchupId
      ) ?? [];

    if (
      group.length >=
        NEWSLETTER_INTELLIGENCE_POLICY
          .maximumStorylinesPerMatchup
    ) {
      continue;
    }

    group.push(entry.storyline);

    selected.set(
      entry.matchup.matchupId,
      group
    );

    usedKeys.add(
      entry.storyline.storylineKey
    );

    selectedStorylineCount += 1;
  }

  return {
    status:
      selectedStorylineCount > 0
        ? "ready"
        : "empty",

    matchups: matchups.map(matchup => ({
      matchupId: matchup.matchupId,
      storylines:
        selected.get(matchup.matchupId) ?? [],
    })),

    selectedStorylineCount,

    editorialInstructions: [
      ...EDITORIAL_INSTRUCTIONS,
    ],
  };
}
