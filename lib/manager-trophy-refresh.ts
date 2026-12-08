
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
  reconcileTrophyRevisions,
  type TrophyEditionRevision,
} from "./manager-trophy-revision";

import {
  getExpectedTrophySeasons,
  type ManagerTrophySourceInput,
} from "./manager-trophy-source-provider";

import type {
  WeeklyTrophyEdition,
} from "./weekly-trophy-collection";

import type {
  ManagerSuperlativeEdition,
} from "./manager-superlative-collection";

export type ManagerTrophyArchive = {

  weekly: readonly TrophyEditionRevision<
    WeeklyTrophyEdition
  >[];

  annual: readonly TrophyEditionRevision<
    AnnualTrophyEdition
  >[];

  superlatives: readonly TrophyEditionRevision<
    ManagerSuperlativeEdition
  >[];
};

export type ManagerTrophyRefreshResult = {
  status:
    | "updated"
    | "unchanged"
    | "rejected"
    | "blocked";

  archive: ManagerTrophyArchive;
};

export function emptyManagerTrophyArchive():
  ManagerTrophyArchive {

  return {
    weekly: [],
    annual: [],
    superlatives: [],
  };
}

export function refreshManagerTrophyArchive(
  existing: ManagerTrophyArchive,
  incoming: Partial<ManagerTrophyArchive>,
  publicationAuthorized: boolean
): ManagerTrophyRefreshResult {

  if (publicationAuthorized !== true) {

    return {
      status: "blocked",
      archive: emptyManagerTrophyArchive(),
    };
  }

  const weekly = reconcileTrophyRevisions(
    existing.weekly,
    incoming.weekly ?? [],
    true,
    edition =>
      buildWeeklyTrophySource(edition).complete
  );

  const annual = reconcileTrophyRevisions(
    existing.annual,
    incoming.annual ?? [],
    true,
    edition =>
      buildAnnualTrophySource(edition).complete
  );

  const superlatives = reconcileTrophyRevisions(
    existing.superlatives,
    incoming.superlatives ?? [],
    true,
    edition =>
      buildSuperlativeTrophySource(edition).complete
  );

  const results = [
    weekly,
    annual,
    superlatives,
  ];

  if (
    results.some(
      result =>
        result.status === "rejected" ||
        result.status === "blocked"
    )
  ) {

    return {
      status: "rejected",
      archive: emptyManagerTrophyArchive(),
    };
  }

  return {

    status: results.some(
      result => result.status === "updated"
    )
      ? "updated"
      : "unchanged",

    archive: {
      weekly: weekly.editions,
      annual: annual.editions,
      superlatives: superlatives.editions,
    },
  };
}

export function createTrophySourceInput(
  archive: ManagerTrophyArchive,
  lastCompletedSeason: number,
  publicationAuthorized: boolean
): ManagerTrophySourceInput {

  const expectedSeasons =
    getExpectedTrophySeasons(
      lastCompletedSeason
    );

  if (
    publicationAuthorized !== true ||
    expectedSeasons.length === 0
  ) {

    return {
      lastCompletedSeason,
      publicationAuthorized: false,
    };
  }

  const verified =
    refreshManagerTrophyArchive(
      archive,
      {},
      true
    );

  if (
    verified.status !== "unchanged"
  ) {

    return {
      lastCompletedSeason,
      publicationAuthorized: false,
    };
  }

  return {

    lastCompletedSeason,
    publicationAuthorized: true,

    weeklyEditions:
      verified.archive.weekly.map(
        entry => entry.edition
      ),

    annualEditions:
      verified.archive.annual.map(
        entry => entry.edition
      ),

    superlativeEditions:
      verified.archive.superlatives.map(
        entry => entry.edition
      ),
  };
}
