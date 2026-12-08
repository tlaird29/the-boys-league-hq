import {
  LEAGUE_START_YEAR,
} from "./league-managers";

import {
  buildWeeklyTrophySource,
} from "./manager-trophy-weekly-source";

import {
  buildAnnualTrophySource,
  type AnnualTrophyEdition,
} from "./manager-trophy-annual-source";

import {
  buildSuperlativeTrophySource,
} from "./manager-trophy-superlative-source";

import {
  getLifetimeManagerTrophies,
  type TrophyCaseSources,
} from "./manager-trophy-case-adapter";

import type {
  LeagueHistoricalRecords,
} from "./league-data-provider";

import type {
  WeeklyTrophyEdition,
} from "./weekly-trophy-collection";

import type {
  ManagerSuperlativeEdition,
} from "./manager-superlative-collection";

export const MANAGER_TROPHY_SOURCE_POLICY = {
  version: "1.0.0",
  minimumSeason: LEAGUE_START_YEAR,
  includeFormerManagers: false,
  duplicateChampionships: false,
  sharedAwards: true,
  productionRetrievalEnabled: false,
  automaticPublicationEnabled: false,
} as const;

export type ManagerTrophySourceInput = {
  lastCompletedSeason: number;
  publicationAuthorized: boolean;
  weeklyEditions?: readonly WeeklyTrophyEdition[];
  annualEditions?: readonly AnnualTrophyEdition[];
  superlativeEditions?:
    readonly ManagerSuperlativeEdition[];
};

export function getExpectedTrophySeasons(
  lastCompletedSeason: number
): number[] {
  if (
    !Number.isInteger(lastCompletedSeason) ||
    lastCompletedSeason < LEAGUE_START_YEAR ||
    lastCompletedSeason > 2100
  ) {
    return [];
  }

  return Array.from(
    {
      length:
        lastCompletedSeason -
        LEAGUE_START_YEAR + 1,
    },
    (_, index) => LEAGUE_START_YEAR + index
  );
}

export function buildManagerTrophySources(
  input: ManagerTrophySourceInput
): TrophyCaseSources {
  const expectedSeasons =
    getExpectedTrophySeasons(
      input.lastCompletedSeason
    );

  if (
    input.publicationAuthorized !== true ||
    expectedSeasons.length === 0
  ) {
    return {
      historicalCoverage: {
        expectedSeasons,
        weekly: [],
        annual: [],
        superlatives: [],
      },
    };
  }

  return {
    historicalCoverage: {
      expectedSeasons,

      weekly: (input.weeklyEditions ?? [])
        .map(buildWeeklyTrophySource),

      annual: (input.annualEditions ?? [])
        .map(buildAnnualTrophySource),

      superlatives:
        (input.superlativeEditions ?? [])
          .map(buildSuperlativeTrophySource),
    },
  };
}

export function buildHistoricalManagerTrophyCase(
  records: LeagueHistoricalRecords | null,
  managerId: string,
  input: ManagerTrophySourceInput
) {
  return getLifetimeManagerTrophies(
    input.publicationAuthorized === true
      ? records
      : null,
    managerId,
    buildManagerTrophySources(input)
  );
}
