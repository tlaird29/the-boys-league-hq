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
  buildPlayoffStorylines,
  type NewsletterStandingsSnapshot,
} from "./newsletter-playoff-storylines";

import {
  buildSeasonComparisonStorylines,
  type NewsletterSeasonHistory,
} from "./newsletter-season-comparisons";

import {
  buildLeagueLoreStorylines,
  type NewsletterLoreEntry,
} from "./newsletter-league-lore";

import {
  buildHistoricalNewsletterContext,
  type HistoricalNewsletterContextResult,
} from "./newsletter-historical-context";

import {
  validateNewsletterMatchupContext,
} from "./newsletter-historical-evidence";

import {
  buildPublishedCareerStorylines,
  type PublishedNewsletterHistory,
} from "./newsletter-published-history";

import type {
  NewsletterEvidenceRegistry,
} from "./newsletter-evidence-registry";

import {
  reviewNewsletterOriginality,
  type NewsletterEditorialMemory,
  type NewsletterOriginalityIssue,
} from "./newsletter-editorial-memory";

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

  standingsHistory?: {
    previous: NewsletterStandingsSnapshot;
    current: NewsletterStandingsSnapshot;
  };

  seasonHistory?: NewsletterSeasonHistory;

  leagueLore?: readonly NewsletterLoreEntry[];

  publishedCareer?: PublishedNewsletterHistory;
};

export type NewsletterHistoricalAdapterInput = {
  mode: "fictional" | "production";

  permissions: HistoricalPermissions;

  matchups: readonly NewsletterMatchupContext[];

  sources: NewsletterHistoricalSourceBundle;

  history?: readonly NewsletterStorylineHistory[];

  evidenceRegistry?: NewsletterEvidenceRegistry;

  editorialMemory?: NewsletterEditorialMemory;
};

export type NewsletterGenerationContext = {
  status: "blocked" | "ready" | "empty";

  historicalContext: HistoricalNewsletterContextResult;

  editorialMemory: {
    recentOpenings: readonly string[];
    recentPunchlines: readonly string[];
    editionCount: number;
  };

  instructions: string[];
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

function inputAllowed(
  input: NewsletterHistoricalAdapterInput
): boolean {
  return (
    input.mode === "fictional" ||
    (
      input.mode === "production" &&
      productionAllowed(input.permissions) &&
      !!input.evidenceRegistry &&
      !!input.editorialMemory
    )
  );
}

export function buildHistoricalStorylineCandidates(
  input: NewsletterHistoricalAdapterInput
): HistoricalStoryline[] {
  if (!inputAllowed(input)) {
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
      !validateNewsletterMatchupContext(matchup)
    ) {
      continue;
    }

    // Prefer verified individual matchup history
    // when complete coverage is available.
    if (
      input.sources.matchupCoverageVerified === true
    ) {
      const individual =
        buildHistoricalMatchupStorylines(
          input.sources.games,
          matchup
        );

      add(individual);
    }

    // Published aggregate history is contextual
    // evidence, not a substitute for raw games.
    if (input.sources.publishedCareer) {
      const published =
        buildPublishedCareerStorylines(
          input.sources.publishedCareer,
          matchup
        ).filter(storyline => {
          if (
            storyline.category === "head-to-head" &&
            input.sources.matchupCoverageVerified
          ) {
            return false;
          }

          if (
            (
              storyline.category ===
                "championship-history" ||
              storyline.category ===
                "championship-drought"
            ) &&
            input.sources.championshipHistory
              ?.coverageVerified
          ) {
            return false;
          }

          return true;
        });

      add(published);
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

    if (input.sources.standingsHistory) {
      add(
        buildPlayoffStorylines(
          input.sources.standingsHistory.previous,
          input.sources.standingsHistory.current,
          matchup
        )
      );
    }

    if (input.sources.seasonHistory) {
      add(
        buildSeasonComparisonStorylines(
          input.sources.seasonHistory,
          matchup
        )
      );
    }

    if (input.sources.leagueLore) {
      add(
        buildLeagueLoreStorylines(
          input.sources.leagueLore,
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
  if (!inputAllowed(input)) {
    return {
      status: "blocked",
      matchups: [],
      selectedStorylineCount: 0,
      editorialInstructions: [],
    };
  }

  const candidates =
    buildHistoricalStorylineCandidates(input);

  const history = [
    ...(input.history ?? []),

    ...(
      input.editorialMemory?.storylineHistory ??
      []
    ),
  ];

  return buildHistoricalNewsletterContext({
    mode: input.mode,
    permissions: input.permissions,
    matchups: input.matchups,
    history,
    candidates,
    evidenceRegistry: input.evidenceRegistry,
  });
}

export function buildNewsletterGenerationContext(
  input: NewsletterHistoricalAdapterInput
): NewsletterGenerationContext {
  const historicalContext =
    buildNewsletterHistoricalIntelligence(input);

  if (historicalContext.status === "blocked") {
    return {
      status: "blocked",
      historicalContext,

      editorialMemory: {
        recentOpenings: [],
        recentPunchlines: [],
        editionCount: 0,
      },

      instructions: [],
    };
  }

  const memory = input.editorialMemory;

  return {
    status: historicalContext.status,

    historicalContext,

    editorialMemory: {
      recentOpenings:
        memory?.recentOpenings ?? [],

      recentPunchlines:
        memory?.recentPunchlines ?? [],

      editionCount:
        memory?.editionCount ?? 0,
    },

    instructions: [
      ...historicalContext.editorialInstructions,

      "Write one continuous weekly article.",

      "Use current-week performances as the main storyline.",

      "Use historical references only when they add meaningful context.",

      "Previous openings and punchlines are supplied only to avoid repetition.",

      "Never treat previous newsletter jokes as factual evidence.",

      "Create original transitions and punchlines.",

      "Changing names or scores does not make an old joke original.",

      "Do not manufacture drama when the data does not support it.",

      "GOAT of the Week is the highest-scoring eligible team.",

      "BUM of the Week is the lowest-scoring eligible team.",

      "Close with ICE TF UP! 🏈.",
    ],
  };
}

export function reviewGeneratedNewsletter(
  input: NewsletterHistoricalAdapterInput,
  opening: string,
  punchlines: readonly string[],
  entityNames: readonly string[] = []
): {
  status: "blocked" | "ready" | "regenerate";
  issues: NewsletterOriginalityIssue[];
} {
  if (!inputAllowed(input)) {
    return {
      status: "blocked",
      issues: [],
    };
  }

  const memory = input.editorialMemory ?? {
    storylineHistory: [],
    recentOpenings: [],
    recentPunchlines: [],
    editionCount: 0,
  };

  const issues = reviewNewsletterOriginality(
    opening,
    punchlines,
    memory,
    entityNames
  );

  return {
    status:
      issues.length > 0
        ? "regenerate"
        : "ready",

    issues,
  };
}