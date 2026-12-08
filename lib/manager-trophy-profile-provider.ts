
import {
  findManagerById,
} from "./league-managers";

import {
  buildHistoricalManagerTrophyCase,
} from "./manager-trophy-source-provider";

import {
  createTrophySourceInput,
  emptyManagerTrophyArchive,
  type ManagerTrophyArchive,
} from "./manager-trophy-refresh";

import type {
  LeagueHistoricalRecords,
} from "./league-data-provider";

export type ManagerTrophyArchiveLoader =
  () => Promise<ManagerTrophyArchive>;

export type ManagerTrophyProfileOptions = {

  records: LeagueHistoricalRecords | null;

  managerId: string;

  lastCompletedSeason: number;

  publicationAuthorized: boolean;

  loadArchive?: ManagerTrophyArchiveLoader;
};

export async function getManagerTrophyProfile(
  options: ManagerTrophyProfileOptions
) {

  const {
    records,
    managerId,
    lastCompletedSeason,
    publicationAuthorized,
    loadArchive,
  } = options;

  function unavailable() {

    return buildHistoricalManagerTrophyCase(
      null,
      managerId,
      {
        lastCompletedSeason,
        publicationAuthorized: false,
      }
    );
  }

  if (
    publicationAuthorized !== true ||
    !records ||
    !findManagerById(managerId)
  ) {
    return unavailable();
  }

  const championshipOnly = () =>
    buildHistoricalManagerTrophyCase(
      records,
      managerId,
      {
        lastCompletedSeason,
        publicationAuthorized: true,
      }
    );

  if (!loadArchive) {
    return championshipOnly();
  }

  try {

    const archive = await loadArchive();

    const sourceInput =
      createTrophySourceInput(
        archive,
        lastCompletedSeason,
        publicationAuthorized
      );

    if (
      sourceInput.publicationAuthorized !== true
    ) {
      return championshipOnly();
    }

    return buildHistoricalManagerTrophyCase(
      records,
      managerId,
      sourceInput
    );

  } catch {

    // Preserve verified championship history
    // when the separate award archive is
    // temporarily unavailable.

    return championshipOnly();
  }
}

export function createEmptyTrophyArchiveLoader():
  ManagerTrophyArchiveLoader {

  return async () =>
    emptyManagerTrophyArchive();
}
