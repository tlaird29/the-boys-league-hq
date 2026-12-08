import type {
  ManagerTrophy,
  TrophyCategory,
} from "./manager-trophy-case";

import type {
  VerifiedAwardCollection,
} from "./manager-trophy-case-adapter";

export type AwardSeasonCoverage = {
  season: number;
  complete: boolean;
  awards: readonly ManagerTrophy[];
};

export function buildVerifiedAwardCoverage(
  expectedSeasons: readonly number[],
  seasons: readonly AwardSeasonCoverage[],
  category: TrophyCategory
) {
  const expected = [...new Set(expectedSeasons)]
    .sort((a, b) => a - b);

  const missingSeasons: number[] = [];
  const incompleteSeasons: number[] = [];
  const duplicateSeasons: number[] = [];
  const invalidSeasons: number[] = [];
  const awards: ManagerTrophy[] = [];

  for (const season of expected) {
    const matches = seasons.filter(
      item => item.season === season
    );

    if (matches.length === 0) {
      missingSeasons.push(season);
      continue;
    }

    if (matches.length > 1) {
      duplicateSeasons.push(season);
      continue;
    }

    const source = matches[0];

    if (!source.complete) {
      incompleteSeasons.push(season);
      continue;
    }

    const invalid = source.awards.some(
      award =>
        award.season !== season ||
        award.category !== category ||
        award.verified !== true
    );

    if (invalid) {
      invalidSeasons.push(season);
      continue;
    }

    awards.push(...source.awards);
  }

  const complete =
    expected.length > 0 &&
    missingSeasons.length === 0 &&
    incompleteSeasons.length === 0 &&
    duplicateSeasons.length === 0 &&
    invalidSeasons.length === 0;

  const collection: VerifiedAwardCollection = {
    complete,
    awards: complete ? awards : [],
  };

  return {
    category,
    expectedSeasons: expected,
    missingSeasons,
    incompleteSeasons,
    duplicateSeasons,
    invalidSeasons,
    collection,
  };
}
