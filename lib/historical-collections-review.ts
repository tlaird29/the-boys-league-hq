// Read-only cross-collection verification. Readers must be the same authorized
// projections used by the public pages; this module grants no permissions.
import { getCurrentArchiveSeason } from "../app/season-recaps";

export function historicalDirectoryTarget(date = new Date()) {
  return getCurrentArchiveSeason(date);
}

export type CollectionState = "available" | "unavailable" | "blocked";
type AnnualEdition = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  publicationAuthorized: boolean;
};
type TrophyCoverage = {
  managerId: string;
  verified: boolean;
  complete: boolean;
  totals: {
    championship: number | null;
    annual: number | null;
    weekly: number | null;
    superlative: number | null;
  };
};
type ReviewInput = {
  seasons: readonly number[];
  managerIds: readonly string[];
  recordBookAllowed: boolean;
  archiveReadEnabled: boolean;
  annualReadAllowed: boolean;
  readArchive: (season: number) => Promise<{ season: number } | null>;
  readAnnual: () => Promise<readonly AnnualEdition[]>;
  readTrophy: (managerId: string) => Promise<TrophyCoverage>;
};

export async function reviewHistoricalCollections(input: ReviewInput) {
  const seasons = [...new Set(input.seasons)]
    .filter(year => Number.isInteger(year) && year >= 2020 && year <= 2100)
    .sort((a, b) => b - a);
  const managerIds = [...new Set(input.managerIds)];
  const availableArchives = new Set<number>();
  const availableAwards = new Set<number>();
  const trophies = new Map<string, TrophyCoverage>();

  // Do not contact a reader when its existing gate is closed.
  // Bound concurrent reads, including in future larger season directories.
  if (input.archiveReadEnabled) {
    for (let i = 0; i < seasons.length; i += 3) {
      await Promise.all(seasons.slice(i, i + 3).map(async season => {
        try {
          const result = await input.readArchive(season);
          if (result?.season === season) availableArchives.add(season);
        } catch {
          // Unavailable is not evidence that a season has no records.
        }
      }));
    }
  }

  if (input.annualReadAllowed) {
    try {
      const editions = await input.readAnnual();
      const counts = new Map<number, number>();
      for (const edition of editions) {
        counts.set(edition.season, (counts.get(edition.season) ?? 0) + 1);
      }
      for (const edition of editions) {
        if (counts.get(edition.season) === 1 &&
            edition.seasonComplete === true &&
            edition.historicalCoverageVerified === true &&
            edition.publicationAuthorized === true) {
          availableAwards.add(edition.season);
        }
      }
    } catch {
      // A failed read must not imply that no awards exist.
    }
  }

  if (input.recordBookAllowed) {
    for (let i = 0; i < managerIds.length; i += 3) {
      await Promise.all(managerIds.slice(i, i + 3).map(async managerId => {
        try {
          const trophy = await input.readTrophy(managerId);
          if (trophy.managerId === managerId && trophy.verified === true) {
            trophies.set(managerId, trophy);
          }
        } catch {
          // Individual manager failures do not mask other results.
        }
      }));
    }
  }

  function state(allowed: boolean, available: boolean): CollectionState {
    return !allowed ? "blocked" : available ? "available" : "unavailable";
  }

  const categories = ["championship", "annual", "weekly", "superlative"] as const;
  return {
    recordBook: state(input.recordBookAllowed, input.recordBookAllowed),
    seasons: seasons.map(season => ({
      season,
      archive: state(input.archiveReadEnabled, availableArchives.has(season)),
      annualAwards: state(input.annualReadAllowed, availableAwards.has(season)),
    })),
    managers: managerIds.map(managerId => {
      const trophy = trophies.get(managerId);
      const coverage = Object.fromEntries(categories.map(category => {
        const value = trophy?.totals[category];
        return [category, state(input.recordBookAllowed,
          typeof value === "number" && Number.isSafeInteger(value) && value >= 0)];
      })) as Record<typeof categories[number], CollectionState>;
      return {
        managerId,
        coverage,
        lifetime: state(input.recordBookAllowed, trophy?.complete === true &&
          categories.every(category => coverage[category] === "available")),
      };
    }),
  };
}
