
import type {
  LeagueHistoricalRecords,
} from "./league-data-provider";

import {
  findManagerById,
} from "./league-managers";

import {
  buildManagerTrophyCase,
  type ManagerTrophy,
  type TrophyCategory,
} from "./manager-trophy-case";

export type VerifiedAwardCollection = {
  complete: boolean;
  awards: readonly ManagerTrophy[];
};

export type TrophyCaseSources = {
  annual?: VerifiedAwardCollection;
  weekly?: VerifiedAwardCollection;
  superlatives?: VerifiedAwardCollection;
};

export function getLifetimeManagerTrophies(
  records: LeagueHistoricalRecords | null,
  managerId: string,
  sources: TrophyCaseSources = {}
) {

  const manager = findManagerById(managerId);

  const profile = records?.managerProfiles.find(
    item => item.managerId === managerId
  );

  const championshipData =
    profile?.championships ?? null;

  const championshipAwards: ManagerTrophy[] = [];

  if (
    manager &&
    championshipData &&
    records
  ) {

    for (
      const champion of
      records.championshipHistory.rafters
    ) {

      if (
        champion.managerName !== manager.name ||
        !championshipData.championshipSeasons.includes(
          champion.year
        )
      ) {
        continue;
      }

      championshipAwards.push({
        managerId: manager.id,
        awardId: "league-champion",
        title: "League Champion",
        category: "championship",
        season: champion.year,
        teamName: champion.teamName,
        verified: true,
      });
    }
  }

  function collection(
    category: TrophyCategory,
    source?: VerifiedAwardCollection
  ) {

    const authorized = Boolean(
      records &&
      manager &&
      source?.complete
    );

    return buildManagerTrophyCase(
      managerId,
      (source?.awards ?? []).filter(
        award => award.category === category
      ),
      authorized
    );
  }

  const expectedChampionships =
    championshipData?.championships;

  const distinctChampionships =
    new Set(
      championshipAwards.map(
        award => award.season
      )
    ).size;

  const championships = collection(
    "championship",
    {
      complete:
        championshipData !== null &&
        expectedChampionships ===
          distinctChampionships,
      awards: championshipAwards,
    }
  );

  const annual = collection(
    "annual",
    sources.annual
  );

  const weekly = collection(
    "weekly",
    sources.weekly
  );

  const superlatives = collection(
    "superlative",
    sources.superlatives
  );

  const complete =
    championships.available &&
    annual.available &&
    weekly.available &&
    superlatives.available;

  const trophies = [
    ...championships.trophies,
    ...annual.trophies,
    ...weekly.trophies,
    ...superlatives.trophies,
  ].sort((a, b) =>
    b.season - a.season ||
    (b.week ?? 99) - (a.week ?? 99) ||
    a.title.localeCompare(b.title)
  );

  return {
    managerId,
    complete,
    total: complete ? trophies.length : null,
    championships,
    annual,
    weekly,
    superlatives,
    trophies,
  };
}

export type LifetimeManagerTrophies =
  ReturnType<typeof getLifetimeManagerTrophies>;
