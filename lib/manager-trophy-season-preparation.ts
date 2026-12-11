import {
  reconcileSeasonAwards,
} from "./season-award-reconciliation";

import {
  prepareSeasonTrophyEdition,
} from "./season-trophy-edition-adapter";

import {
  buildWeeklyTrophySource,
} from "./manager-trophy-weekly-source";

import {
  buildAnnualTrophySource,
} from "./manager-trophy-annual-source";

import type {
  SeasonAwardsInput,
} from "./season-awards";

import type {
  SeasonAward,
} from "./season-award-types";

import type {
  AwardSeasonCoverage,
} from "./manager-trophy-case-coverage";

export function prepareManagerSeasonTrophies(
  input: SeasonAwardsInput,
  approvedAwards: readonly SeasonAward[],
  publicationAuthorized: boolean
) {
  const unavailable = (): AwardSeasonCoverage => ({
    season: input.season,
    complete: false,
    awards: [],
  });

  const blocked = (
    issues: string[]
  ) => ({
    status: "blocked" as const,
    season: input.season,
    issues,
    annual: unavailable(),
    weekly: unavailable(),
    databaseWrites: 0,
    automaticPublicationEnabled: false,
  });

  if (publicationAuthorized !== true) {
    return blocked([
      "Publication authorization required.",
    ]);
  }

  const reconciliation =
    reconcileSeasonAwards(input);

  if (!reconciliation.verified) {
    return blocked(
      reconciliation.issues
    );
  }

  const prepared =
    prepareSeasonTrophyEdition(
      input,
      publicationAuthorized
    );

  if (
    prepared.status !== "prepared" ||
    !prepared.edition
  ) {
    return blocked(prepared.issues);
  }

  const weekly =
    buildWeeklyTrophySource(
      prepared.edition
    );

  if (!weekly.complete) {
    return blocked([
      "Weekly trophy source validation failed.",
    ]);
  }

  const calculated =
    reconciliation.statistics.awards;

  const reviewAwards =
    calculated.filter(
      award => award.method === "review"
    );

  const approvedIds = new Set(
    approvedAwards.map(award => award.id)
  );

  if (
    approvedIds.size !== approvedAwards.length ||
    approvedAwards.some(
      award =>
        award.season !== input.season ||
        award.method !== "review" ||
        award.status !== "approved" ||
        !reviewAwards.some(
          expected => expected.id === award.id
        )
    )
  ) {
    return blocked([
      "Invalid commissioner-approved awards.",
    ]);
  }

  const annualAwards =
    calculated.map(award => {
      if (award.method === "automatic") {
        return award;
      }

      return approvedAwards.find(
        approved =>
          approved.id === award.id
      ) ?? award;
    });

  const annual =
    buildAnnualTrophySource({
      season: input.season,

      seasonComplete:
        input.finalSeason?.finished === true,

      historicalCoverageVerified:
        input.historicalCoverageVerified,

      publicationAuthorized,

      awards: annualAwards,
    });

  return {
    status: annual.complete
      ? "prepared" as const
      : "awaiting-review" as const,

    season: input.season,

    issues: annual.complete
      ? []
      : [
          "Annual award review or validation remains incomplete.",
        ],

    annual,

    weekly,

    databaseWrites: 0,

    automaticPublicationEnabled: false,
  };
}