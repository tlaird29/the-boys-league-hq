
import {
  NEWSLETTER_INTELLIGENCE_POLICY,
  type HistoricalStoryline,
  type NewsletterMatchupContext,
  type NewsletterStorylineHistory,
} from "./newsletter-historical-intelligence";

import {
  buildHistoricalMatchupStorylines,
  type HistoricalNewsletterGame,
} from "./newsletter-historical-matchups";

import {
  buildCareerMilestoneStorylines,
} from "./newsletter-career-milestones";

import {
  buildChampionshipStorylines,
  type NewsletterChampionshipHistory,
} from "./newsletter-championship-storylines";

import {
  buildRecordStorylines,
} from "./newsletter-record-storylines";

import {
  buildTrophyStorylines,
  type NewsletterTrophyHistory,
} from "./newsletter-trophy-storylines";

import {
  buildTradeStorylines,
  type NewsletterTradeImpact,
} from "./newsletter-trade-storylines";

import {
  buildHistoricalNewsletterContext,
  type HistoricalNewsletterContextResult,
} from "./newsletter-historical-context";

import type {
  HistoricalPermissions,
} from "./historical-access-policy";

export type NewsletterHistoricalSourceBundle = {
  games: readonly HistoricalNewsletterGame[];
  currentGames: readonly HistoricalNewsletterGame[];
  careerCoverageVerified: boolean;
  matchupCoverageVerified: boolean;
  championshipHistory?:
    NewsletterChampionshipHistory;
  scoringRecordCoverageVerified?: boolean;
  trophyHistory?: NewsletterTrophyHistory;
  tradeHistory?: readonly NewsletterTradeImpact[];
};

export type NewsletterHistoricalAdapterInput = {
  mode: "fictional" | "production";
  permissions: HistoricalPermissions;
  matchups: readonly NewsletterMatchupContext[];
  sources: NewsletterHistoricalSourceBundle;
  history?: readonly NewsletterStorylineHistory[];
};

function productionAllowed(
  permissions: HistoricalPermissions
): boolean {

  return (
    NEWSLETTER_INTELLIGENCE_POLICY.productionEnabled &&
    permissions.personalRetrieval &&
    permissions.historicalRetention &&
    permissions.calculatedStatisticsRetention &&
    permissions.aiProcessing &&
    permissions.leaguePublication &&
    permissions.newsletterDelivery
  );
}

export function buildHistoricalStorylineCandidates(
  input: NewsletterHistoricalAdapterInput
): HistoricalStoryline[] {

  if (
    input.mode !== "fictional" &&
    (
      input.mode !== "production" ||
      !productionAllowed(input.permissions)
    )
  ) {
    return [];
  }

  const candidates =
    new Map<string, HistoricalStoryline>();

  const conflicts = new Set<string>();

  function add(
    storylines: readonly HistoricalStoryline[]
  ) {

    for (const storyline of storylines) {

      if (conflicts.has(storyline.id)) {
        continue;
      }

      const previous =
        candidates.get(storyline.id);

      if (
        previous &&
        JSON.stringify(previous) !==
          JSON.stringify(storyline)
      ) {

        candidates.delete(storyline.id);

        conflicts.add(storyline.id);

        continue;
      }

      candidates.set(
        storyline.id,
        storyline
      );
    }
  }

  for (const matchup of input.matchups) {

    if (
      input.sources.matchupCoverageVerified
        === true
    ) {

      add(
        buildHistoricalMatchupStorylines(
          input.sources.games,
          matchup
        )
      );
    }

    const currentGames =
      input.sources.currentGames.filter(
        game =>
          game.season === matchup.season &&
          game.week === matchup.week &&
          matchup.managerIds.includes(
            game.managerA
          ) &&
          matchup.managerIds.includes(
            game.managerB
          )
      );

    if (currentGames.length === 1) {

      add(
        buildCareerMilestoneStorylines(
          input.sources.games,
          currentGames[0],
          matchup,
          input.sources.careerCoverageVerified
        )
      );
    }

    if (input.sources.championshipHistory) {

      add(
        buildChampionshipStorylines(
          input.sources.championshipHistory,
          matchup
        )
      );
    }

    if (
      input.sources.scoringRecordCoverageVerified
        === true
    ) {

      add(
        buildRecordStorylines(
          input.sources.games,
          input.sources.currentGames,
          matchup,
          true
        )
      );
    }

    if (input.sources.trophyHistory) {

      add(
        buildTrophyStorylines(
          input.sources.trophyHistory,
          matchup
        )
      );
    }

    if (input.sources.tradeHistory) {

      add(
        buildTradeStorylines(
          input.sources.tradeHistory,
          matchup
        )
      );
    }
  }

  return [...candidates.values()];
}

export function buildNewsletterHistoricalIntelligence(
  input: NewsletterHistoricalAdapterInput
): HistoricalNewsletterContextResult {

  const candidates =
    buildHistoricalStorylineCandidates(input);

  return buildHistoricalNewsletterContext({
    mode: input.mode,
    permissions: input.permissions,
    matchups: input.matchups,
    history: input.history,
    candidates,
  });
}
