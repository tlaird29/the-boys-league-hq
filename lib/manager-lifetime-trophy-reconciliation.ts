import type {
  LifetimeManagerTrophies,
} from "./manager-trophy-case-adapter";

import type {
  TrophyCategory,
} from "./manager-trophy-case";

export function reconcileLifetimeManagerTrophies(
  profile: LifetimeManagerTrophies
) {
  const issues: string[] = [];

  const categories = [
    {
      category: "championship",
      collection: profile.championships,
    },
    {
      category: "annual",
      collection: profile.annual,
    },
    {
      category: "weekly",
      collection: profile.weekly,
    },
    {
      category: "superlative",
      collection: profile.superlatives,
    },
  ] as const;

  const totals: Record<
    TrophyCategory,
    number | null
  > = {
    championship: null,
    annual: null,
    weekly: null,
    superlative: null,
  };

  const identities = new Set<string>();

  const championshipSeasons =
    new Set<number>();

  for (const item of categories) {
    const {
      category,
      collection,
    } = item;

    if (!collection.available) {
      if (
        collection.total !== null ||
        collection.trophies.length !== 0
      ) {
        issues.push(
          `${category}: unavailable collection contains totals.`
        );
      }

      continue;
    }

    totals[category] =
      collection.trophies.length;

    if (
      collection.total !==
      collection.trophies.length
    ) {
      issues.push(
        `${category}: trophy total mismatch.`
      );
    }

    for (const trophy of collection.trophies) {
      if (
        trophy.managerId !== profile.managerId ||
        trophy.category !== category ||
        trophy.verified !== true
      ) {
        issues.push(
          `${category}: invalid trophy recipient or category.`
        );
      }

      const identity = JSON.stringify([
        trophy.managerId,
        trophy.category,
        trophy.season,
        trophy.week ?? null,
        trophy.awardId.trim().toLowerCase(),
      ]);

      if (identities.has(identity)) {
        issues.push(
          "Duplicate lifetime trophy."
        );
      }

      identities.add(identity);

      if (category === "championship") {
        if (
          championshipSeasons.has(
            trophy.season
          )
        ) {
          issues.push(
            "Duplicate championship season."
          );
        }

        championshipSeasons.add(
          trophy.season
        );
      }

      if (
        category === "annual" &&
        [
          "champion",
          "league-champion",
        ].includes(
          trophy.awardId.trim().toLowerCase()
        )
      ) {
        issues.push(
          "Championship duplicated as an annual award."
        );
      }
    }
  }

  const allAvailable =
    categories.every(
      item => item.collection.available
    );

  if (
    profile.complete !== allAvailable
  ) {
    issues.push(
      "Lifetime collection completeness mismatch."
    );
  }

  const knownTotal =
    categories.reduce(
      (sum, item) =>
        sum +
        item.collection.trophies.length,
      0
    );

  if (
    profile.trophies.length !== knownTotal
  ) {
    issues.push(
      "Combined trophy collection mismatch."
    );
  }

  const combinedIdentities = new Set(
    profile.trophies.map(trophy =>
      JSON.stringify([
        trophy.managerId,
        trophy.category,
        trophy.season,
        trophy.week ?? null,
        trophy.awardId.trim().toLowerCase(),
      ])
    )
  );

  if (
    combinedIdentities.size !==
      identities.size ||
    [...identities].some(
      id => !combinedIdentities.has(id)
    )
  ) {
    issues.push(
      "Combined trophy identities do not reconcile."
    );
  }

  if (
    profile.total !==
      (allAvailable ? knownTotal : null)
  ) {
    issues.push(
      "Lifetime trophy total mismatch."
    );
  }

  return {
    managerId: profile.managerId,

    verified: issues.length === 0,

    complete:
      allAvailable &&
      issues.length === 0,

    totals,

    knownTotal:
      issues.length === 0
        ? knownTotal
        : null,

    lifetimeTotal:
      allAvailable &&
      issues.length === 0
        ? knownTotal
        : null,

    issues,

    automaticPublicationEnabled: false,
  };
}