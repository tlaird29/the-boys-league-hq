import {
  findManagerById,
} from "./league-managers";

import {
  validateTrophyEdition,
  type WeeklyTrophyEdition,
} from "./weekly-trophy-collection";

import type {
  AwardSeasonCoverage,
} from "./manager-trophy-case-coverage";

import type {
  ManagerTrophy,
} from "./manager-trophy-case";

export function buildWeeklyTrophySource(
  edition: WeeklyTrophyEdition
): AwardSeasonCoverage {
  const unavailable: AwardSeasonCoverage = {
    season: edition.season,
    complete: false,
    awards: [],
  };

  if (!validateTrophyEdition(edition).valid) {
    return unavailable;
  }

  const awards: ManagerTrophy[] = [];

  for (const trophy of edition.weeklyTrophies) {
    const manager = findManagerById(
      trophy.managerId
    );

    if (!manager) {
      continue;
    }

    if (manager.name !== trophy.managerName) {
      return unavailable;
    }

    const goat = trophy.trophyType === "goat";

    awards.push({
      managerId: manager.id,
      awardId: goat ? "weekly-goat" : "weekly-bum",
      title: goat
        ? "GOAT of the Week"
        : "BUM of the Week",
      category: "weekly",
      season: edition.season,
      week: trophy.week,
      teamName: trophy.teamName,
      verified: true,
    });
  }

  return {
    season: edition.season,
    complete: true,
    awards,
  };
}
