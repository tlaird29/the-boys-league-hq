
import {
  isActiveManager,
  LEAGUE_START_YEAR,
  type ManagerId,
} from "./league-managers";

export const TROPHY_CATEGORIES = [
  "championship",
  "annual",
  "weekly",
  "superlative",
] as const;

export type TrophyCategory =
  (typeof TROPHY_CATEGORIES)[number];

export type ManagerTrophy = {
  managerId: ManagerId;
  awardId: string;
  title: string;
  category: TrophyCategory;
  season: number;
  week?: number;
  teamName?: string;
  verified: boolean;
};

export type TrophyCaseResult = {
  managerId: string;
  available: boolean;
  total: number | null;
  championships: number | null;
  annualAwards: number | null;
  weeklyAwards: number | null;
  superlatives: number | null;
  trophies: ManagerTrophy[];
};

export function buildManagerTrophyCase(
  managerId: string,
  awards: readonly ManagerTrophy[],
  publicationAuthorized: boolean
): TrophyCaseResult {

  const unavailable: TrophyCaseResult = {
    managerId,
    available: false,
    total: null,
    championships: null,
    annualAwards: null,
    weeklyAwards: null,
    superlatives: null,
    trophies: [],
  };

  if (
    !publicationAuthorized ||
    !isActiveManager(managerId)
  ) {
    return unavailable;
  }

  const unique = new Map<
    string,
    ManagerTrophy
  >();

  for (const award of awards) {

    if (
      award.managerId !== managerId ||
      award.verified !== true
    ) {
      continue;
    }

    if (
      !TROPHY_CATEGORIES.includes(
        award.category
      ) ||
      !Number.isSafeInteger(award.season) ||
      award.season < LEAGUE_START_YEAR ||
      !award.awardId.trim() ||
      !award.title.trim()
    ) {
      return unavailable;
    }

    if (
      award.category === "weekly" &&
      (
        typeof award.week !== "number" ||
        !Number.isSafeInteger(award.week) ||
        award.week < 1 ||
        award.week > 18
      )
    ) {
      return unavailable;
    }

    if (
      award.category !== "weekly" &&
      award.week !== undefined
    ) {
      return unavailable;
    }

    const key = JSON.stringify([
      award.managerId,
      award.category,
      award.season,
      award.week ?? null,
      award.awardId.trim().toLowerCase(),
    ]);

    const normalized = {
      ...award,
      awardId:
        award.awardId.trim().toLowerCase(),
      title: award.title.trim(),
    };

    const existing = unique.get(key);

    if (existing) {
      if (
        existing.title !== normalized.title ||
        existing.teamName !== normalized.teamName
      ) {
        return unavailable;
      }

      continue;
    }

    unique.set(key, normalized);
  }

  const trophies = [...unique.values()]
    .sort((a, b) =>
      b.season - a.season ||
      (b.week ?? 99) - (a.week ?? 99) ||
      a.title.localeCompare(b.title)
    );

  const count = (
    category: TrophyCategory
  ) =>
    trophies.filter(
      trophy => trophy.category === category
    ).length;

  return {
    managerId,
    available: true,
    total: trophies.length,
    championships: count("championship"),
    annualAwards: count("annual"),
    weeklyAwards: count("weekly"),
    superlatives: count("superlative"),
    trophies,
  };
}
