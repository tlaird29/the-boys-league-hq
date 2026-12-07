
import {
  LEAGUE_START_YEAR,
} from "./league-managers";

import {
  getAuthorizedYahooSeason,
} from "./yahoo-authorized-leagues";

export type HistoricalCollectionPlanEntry = {
  season: number;
  leagueKey: string;
  maximumWeek: number;
  throughWeek: number;
  minimumRequestBudget: number;
};

export type HistoricalCollectionPlan = {
  throughSeason: number;
  seasons: HistoricalCollectionPlanEntry[];
  minimumTotalRequests: number;
};

export function buildHistoricalCollectionPlan(
  throughSeason: number,
  verifiedCutoffs:
    Readonly<Record<number, number>>,
  maximumTotalRequests: number
): HistoricalCollectionPlan {

  if (
    !Number.isInteger(throughSeason) ||
    throughSeason < LEAGUE_START_YEAR ||
    !getAuthorizedYahooSeason(throughSeason)
  ) {
    throw new Error(
      "Invalid historical collection target."
    );
  }

  if (
    !Number.isInteger(maximumTotalRequests) ||
    maximumTotalRequests < 1
  ) {
    throw new Error(
      "Invalid total historical request budget."
    );
  }

  const seasons:
    HistoricalCollectionPlanEntry[] = [];

  for (
    let season = LEAGUE_START_YEAR;
    season <= throughSeason;
    season++
  ) {
    const directory =
      getAuthorizedYahooSeason(season);

    if (!directory) {
      throw new Error(
        `Missing authorized season ${season}.`
      );
    }

    const throughWeek =
      verifiedCutoffs[season];

    if (
      !Number.isInteger(throughWeek) ||
      throughWeek < 1 ||
      throughWeek > directory.maximumWeek
    ) {
      throw new Error(
        `Invalid verified cutoff for ${season}.`
      );
    }

    seasons.push({
      season,

      leagueKey:
        directory.leagueKey,

      maximumWeek:
        directory.maximumWeek,

      throughWeek,

      minimumRequestBudget:
        4 + throughWeek,
    });
  }

  const minimumTotalRequests =
    seasons.reduce(
      (total, season) =>
        total + season.minimumRequestBudget,
      0
    );

  if (
    minimumTotalRequests >
    maximumTotalRequests
  ) {
    throw new Error(
      "Insufficient total historical request budget."
    );
  }

  return {
    throughSeason,
    seasons,
    minimumTotalRequests,
  };
}

export function allocateHistoricalSeasonBudget(
  plan: HistoricalCollectionPlan,
  season: number,
  remainingRequests: number
): number {

  if (
    !Number.isInteger(remainingRequests) ||
    remainingRequests < 0
  ) {
    throw new Error(
      "Invalid remaining historical budget."
    );
  }

  const entry =
    plan.seasons.find(
      item => item.season === season
    );

  if (!entry) {
    throw new Error(
      "Season is not in the collection plan."
    );
  }

  const reservedForLaterSeasons =
    plan.seasons
      .filter(item => item.season > season)
      .reduce(
        (total, item) =>
          total + item.minimumRequestBudget,
        0
      );

  const available =
    remainingRequests -
    reservedForLaterSeasons;

  const allocation =
    Math.min(50, available);

  if (
    allocation <
    entry.minimumRequestBudget
  ) {
    throw new Error(
      `Insufficient remaining budget for ${season}.`
    );
  }

  return allocation;
}
