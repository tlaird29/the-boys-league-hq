
import {
  evaluateProprietaryCatalogTrade,
  type ProprietaryCatalog,
} from "./blti-proprietary-catalog";

import {
  validateCurrentBltiCatalog,
} from "./blti-current-catalog-validation";

import {
  buildBltiRosterSelection,
  type BltiVerifiedRoster,
} from "./blti-roster-selection";

export type CurrentBltiTradeRequest = {
  teamA: string;
  teamB: string;
  sideA: readonly string[];
  sideB: readonly string[];
};

export function evaluateCurrentBltiTrade(
  input: {
    catalog: ProprietaryCatalog;
    expectedSeason: number;
    rosters: readonly BltiVerifiedRoster[];
    trade: CurrentBltiTradeRequest;
    now?: number;
  }
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    assessment: null,
    officialRulingsEnabled: false,
  });

  const now = input.now ?? Date.now();

  const validation =
    validateCurrentBltiCatalog(
      input.catalog,
      input.expectedSeason,
      now
    );

  if (!validation.valid) {
    return unavailable(
      validation.errors.join(" ")
    );
  }

  const trade = input.trade;

  if (
    trade.teamA === trade.teamB ||
    trade.sideA.length < 1 ||
    trade.sideB.length < 1 ||
    trade.sideA.length > 3 ||
    trade.sideB.length > 3
  ) {
    return unavailable(
      "Invalid trade selection."
    );
  }

  const rosterA =
    buildBltiRosterSelection({
      catalog: input.catalog,
      rosters: input.rosters,
      teamId: trade.teamA,
      now,
    });

  const rosterB =
    buildBltiRosterSelection({
      catalog: input.catalog,
      rosters: input.rosters,
      teamId: trade.teamB,
      now,
    });

  if (
    rosterA.status !== "ready" ||
    rosterB.status !== "ready"
  ) {
    return unavailable(
      "Verified team rosters unavailable."
    );
  }

  const ownedA = new Set(
    rosterA.players.map(player => player.id)
  );

  const ownedB = new Set(
    rosterB.players.map(player => player.id)
  );

  if (
    trade.sideA.some(id => !ownedA.has(id)) ||
    trade.sideB.some(id => !ownedB.has(id))
  ) {
    return unavailable(
      "Selected player is not available on that team."
    );
  }

  const result =
    evaluateProprietaryCatalogTrade(
      input.catalog,
      trade.sideA,
      trade.sideB,
      now
    );

  if (
    result.status !== "calculated" ||
    !result.assessment
  ) {
    return unavailable(
      result.reason ??
        "Trade calculation unavailable."
    );
  }

  return {
    ...result,

    season: input.catalog.season,

    calculatedAt:
      input.catalog.calculatedAt,

    rosterOwnershipVerified: true,

    assessment: {
      ...result.assessment,

      maximumTradeGap: 25,

      waiverAdditionValueA: 0,

      waiverAdditionValueB: 0,

      goodFaith:
        "Numerical evaluation completed. Starting lineup impact, positional needs and manager context require further review.",

      rosterNeedsVerified: false,

      officialRecommendation: false,
    },

    officialRulingsEnabled: false,
  };
}
