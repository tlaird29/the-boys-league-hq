
import {
  confirmedSeasonManagers,
  eligibleForCareerRankings,
} from "./confirmed-manager-history";

export type HistoricalGamePhase =
  | "regular-season"
  | "championship-playoffs"
  | "consolation";

export type HistoricalGameEligibility = {
  season: number;
  managerName: string;
  opponentName: string;
  phase: HistoricalGamePhase;
  finalized: boolean;
  ownershipVerified: boolean;
};

export function eligibleHistoricalGame(
  game: HistoricalGameEligibility
): boolean {

  if (
    game.finalized !== true ||
    game.ownershipVerified !== true ||
    game.managerName === game.opponentName ||
    (
      game.phase !== "regular-season" &&
      game.phase !== "championship-playoffs"
    )
  ) {
    return false;
  }

  const members =
    confirmedSeasonManagers(game.season);

  return (
    members.some(
      manager =>
        manager.name === game.managerName
    ) &&
    members.some(
      manager =>
        manager.name === game.opponentName
    )
  );
}

export function eligibleCareerGame(
  game: HistoricalGameEligibility
): boolean {

  return (
    eligibleHistoricalGame(game) &&
    eligibleForCareerRankings(
      game.managerName
    )
  );
}

export type ManagerTrophyCategory =
  | "championship"
  | "annual-award"
  | "weekly-award"
  | "manager-superlative";

export type HistoricalManagerTrophy = {
  id: string;
  managerName: string;
  season: number;
  week?: number;
  category: ManagerTrophyCategory;
  title: string;
  verified: boolean;
};

export function buildConfirmedTrophyCase(
  managerName: string,
  trophies:
    readonly HistoricalManagerTrophy[],
  coverage: {
    complete: boolean;
    verified: boolean;
  }
) {

  if (
    !eligibleForCareerRankings(
      managerName
    ) ||
    coverage.complete !== true ||
    coverage.verified !== true
  ) {
    return {
      status: "blocked" as const,
      managerName,
      trophies: [],
      total: null,
    };
  }

  const categories:
    readonly ManagerTrophyCategory[] = [
      "championship",
      "annual-award",
      "weekly-award",
      "manager-superlative",
    ];

  const seen = new Set<string>();

  const collected = trophies.filter(
    trophy => {

      if (
        trophy.managerName !== managerName ||
        trophy.verified !== true ||
        !trophy.id.trim() ||
        !trophy.title.trim() ||
        !categories.includes(
          trophy.category
        ) ||
        !confirmedSeasonManagers(
          trophy.season
        ).some(
          manager =>
            manager.name === managerName
        )
      ) {
        return false;
      }

      if (
        trophy.category === "weekly-award" &&
        (
          typeof trophy.week !== "number" ||
          !Number.isInteger(trophy.week) ||
          trophy.week < 1 ||
          trophy.week > 20
        )
      ) {
        return false;
      }

      const key = JSON.stringify([
        trophy.season,
        trophy.week ?? null,
        trophy.category,
        trophy.title.trim().toLowerCase(),
      ]);

      if (seen.has(key)) {
        return false;
      }

      seen.add(key);

      return true;
    }
  );

  collected.sort(
    (a, b) =>
      b.season - a.season ||
      (b.week ?? 0) - (a.week ?? 0) ||
      a.title.localeCompare(b.title)
  );

  return {
    status: "ready" as const,
    managerName,
    trophies: collected,
    total: collected.length,

    championships:
      collected.filter(
        trophy =>
          trophy.category === "championship"
      ),

    annualAwards:
      collected.filter(
        trophy =>
          trophy.category === "annual-award"
      ),

    weeklyAwards:
      collected.filter(
        trophy =>
          trophy.category === "weekly-award"
      ),

    managerSuperlatives:
      collected.filter(
        trophy =>
          trophy.category ===
            "manager-superlative"
      ),
  };
}
