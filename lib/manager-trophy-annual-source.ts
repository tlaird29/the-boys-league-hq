import {
  findManagerById,
  LEAGUE_START_YEAR,
} from "./league-managers";

import {
  SEASON_AWARD_DEFINITIONS,
  type SeasonAward,
} from "./season-award-types";

import type {
  ManagerTrophy,
} from "./manager-trophy-case";

import type {
  AwardSeasonCoverage,
} from "./manager-trophy-case-coverage";

export type AnnualTrophyEdition = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  publicationAuthorized: boolean;
  awards: readonly SeasonAward[];
};

export function buildAnnualTrophySource(
  edition: AnnualTrophyEdition
): AwardSeasonCoverage {
  const unavailable: AwardSeasonCoverage = {
    season: edition.season,
    complete: false,
    awards: [],
  };

  if (
    !Number.isInteger(edition.season) ||
    edition.season < LEAGUE_START_YEAR ||
    edition.season > 2100 ||
    edition.seasonComplete !== true ||
    edition.historicalCoverageVerified !== true ||
    edition.publicationAuthorized !== true
  ) {
    return unavailable;
  }

  if (
    edition.awards.length !==
    SEASON_AWARD_DEFINITIONS.length
  ) {
    return unavailable;
  }

  const awards: ManagerTrophy[] = [];

  for (const definition of SEASON_AWARD_DEFINITIONS) {
    const matches = edition.awards.filter(
      award => award.id === definition.id
    );

    if (matches.length !== 1) {
      return unavailable;
    }

    const award = matches[0];

    if (
      award.season !== edition.season ||
      award.name !== definition.name ||
      award.method !== definition.method ||
      award.group !== definition.group
    ) {
      return unavailable;
    }

    const finalized =
      definition.method === "automatic"
        ? award.status === "calculated" ||
          award.status === "approved"
        : award.status === "approved";

    if (
      !finalized ||
      award.recipients.length === 0
    ) {
      return unavailable;
    }

    const recipients = new Map<string, string>();

    for (const recipient of award.recipients) {
      if (
        !recipient.managerId.trim() ||
        !recipient.managerName.trim() ||
        !recipient.teamName.trim() ||
        !recipient.evidence.trim()
      ) {
        return unavailable;
      }

      const previous = recipients.get(
        recipient.managerId
      );

      if (
        previous !== undefined &&
        previous !== recipient.teamName
      ) {
        return unavailable;
      }

      recipients.set(
        recipient.managerId,
        recipient.teamName
      );

      const manager = findManagerById(
        recipient.managerId
      );

      if (!manager) {
        continue;
      }

      if (
        manager.name !== recipient.managerName
      ) {
        return unavailable;
      }

      // Championships are supplied exclusively
      // by the championship history adapter.
      if (definition.id === "champion") {
        continue;
      }

      awards.push({
        managerId: manager.id,
        awardId: definition.id,
        title: definition.name,
        category: "annual",
        season: edition.season,
        teamName: recipient.teamName,
        verified: true,
      });
    }
  }

  return {
    season: edition.season,
    complete: true,
    awards,
  };
}
