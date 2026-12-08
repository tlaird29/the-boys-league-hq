import {
  findManagerById,
} from "./league-managers";

import {
  validateManagerSuperlativeEdition,
  type ManagerSuperlativeEdition,
} from "./manager-superlative-collection";

import type {
  ManagerTrophy,
} from "./manager-trophy-case";

import type {
  AwardSeasonCoverage,
} from "./manager-trophy-case-coverage";

export function buildSuperlativeTrophySource(
  edition: ManagerSuperlativeEdition
): AwardSeasonCoverage {
  const unavailable: AwardSeasonCoverage = {
    season: edition.season,
    complete: false,
    awards: [],
  };

  if (
    !validateManagerSuperlativeEdition(edition).valid
  ) {
    return unavailable;
  }

  if (
    edition.superlatives.some(
      award => award.status !== "calculated"
    )
  ) {
    return unavailable;
  }

  const awards = new Map<string, ManagerTrophy>();

  for (const award of edition.superlatives) {
    for (const winner of award.winners) {
      const manager = findManagerById(
        winner.managerId
      );

      if (!manager) {
        continue;
      }

      if (manager.name !== winner.managerName) {
        return unavailable;
      }

      const key = JSON.stringify([
        manager.id,
        edition.season,
        award.id,
      ]);

      const previous = awards.get(key);

      if (previous) {
        if (
          previous.teamName !== winner.teamName
        ) {
          return unavailable;
        }

        continue;
      }

      awards.set(key, {
        managerId: manager.id,
        awardId: award.id,
        title: award.name,
        category: "superlative",
        season: edition.season,
        teamName: winner.teamName,
        verified: true,
      });
    }
  }

  return {
    season: edition.season,
    complete: true,
    awards: [...awards.values()],
  };
}
