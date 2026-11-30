import type {
  ManagerSuperlative,
  ManagerSuperlativeWinner,
} from "./manager-season-superlatives";

export const MANAGER_COLLECTION_POLICY = {
  version: "1.0.0",
  minimumSeason: 2020,
  productionRetrievalEnabled: false,
  automaticPublicationEnabled: false,
} as const;

export const MANAGER_SUPERLATIVE_CATEGORIES = [
  {
    id: "best-regular-season-record",
    name: "Best Regular-Season Record",
    description: "Highest regular-season winning percentage.",
    unit: "%",
    scope: "regular-season",
    icon: "🏆",
  },
  {
    id: "best-scoring-average",
    name: "Best Scoring Average",
    description: "Highest regular-season points per game.",
    unit: "points per game",
    scope: "regular-season",
    icon: "🔥",
  },
  {
    id: "longest-winning-streak",
    name: "Longest Winning Streak",
    description: "Most consecutive regular-season victories.",
    unit: "games",
    scope: "regular-season",
    icon: "📈",
  },
  {
    id: "longest-losing-streak",
    name: "Longest Losing Streak",
    description: "Most consecutive regular-season defeats.",
    unit: "games",
    scope: "regular-season",
    icon: "📉",
  },
  {
    id: "toughest-schedule",
    name: "Toughest Schedule",
    description: "Highest average opponent score during the regular season.",
    unit: "points against per game",
    scope: "regular-season",
    icon: "⚔️",
  },
  {
    id: "easiest-schedule",
    name: "Easiest Schedule",
    description: "Lowest average opponent score during the regular season.",
    unit: "points against per game",
    scope: "regular-season",
    icon: "🛋️",
  },
  {
    id: "best-point-differential",
    name: "Best Point Differential",
    description: "Largest regular-season points-for minus points-against total.",
    unit: "points",
    scope: "regular-season",
    icon: "💪",
  },
  {
    id: "worst-point-differential",
    name: "Worst Point Differential",
    description: "Lowest regular-season points-for minus points-against total.",
    unit: "points",
    scope: "regular-season",
    icon: "💀",
  },
  {
    id: "most-goat-trophies",
    name: "Most GOAT Trophies",
    description: "Most regular-season highest-scoring team trophies.",
    unit: "trophies",
    scope: "regular-season",
    icon: "🐐",
  },
  {
    id: "most-bum-trophies",
    name: "Most BUM Trophies",
    description: "Most regular-season lowest-scoring team trophies.",
    unit: "trophies",
    scope: "regular-season",
    icon: "🗑️",
  },
  {
    id: "largest-victory",
    name: "Largest Margin of Victory",
    description: "Largest winning margin in a regular-season or championship-playoff matchup.",
    unit: "points",
    scope: "combined",
    icon: "💥",
  },
  {
    id: "closest-victory",
    name: "Closest Victory",
    description: "Smallest official winning margin, including playoff tiebreak victories.",
    unit: "points",
    scope: "combined",
    icon: "😰",
  },
] as const;

export type ManagerSuperlativeCategory =
  typeof MANAGER_SUPERLATIVE_CATEGORIES[number];

export type ManagerSuperlativeEdition = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  publicationAuthorized: boolean;
  startWeek: number;
  regularSeasonEndWeek: number;
  championshipWeek: number;

  managers: readonly {
    managerId: string;
    managerName: string;
    teamName: string;
  }[];

  superlatives: readonly ManagerSuperlative[];
};

export type ManagerCollectionFilters = {
  season?: number | "all";
  managerId?: string;
  categoryId?: string;
  scope?: "all" | "regular-season" | "combined";
};

function requireCondition(
  condition: boolean,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function nonempty(value: unknown) {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function winnerIdentity(
  winner: ManagerSuperlativeWinner
) {
  return JSON.stringify([
    winner.managerId,
    winner.week ?? null,
  ]);
}

export function validateManagerSuperlativeEdition(
  edition: ManagerSuperlativeEdition
) {
  try {
    requireCondition(
      Number.isInteger(edition.season) &&
      edition.season >= 2020 &&
      edition.season <= 2100,
      "Invalid season."
    );

    requireCondition(
      edition.seasonComplete === true &&
      edition.historicalCoverageVerified === true &&
      edition.publicationAuthorized === true,
      "Publication requirements are incomplete."
    );

    requireCondition(
      Number.isInteger(edition.startWeek) &&
      Number.isInteger(edition.regularSeasonEndWeek) &&
      Number.isInteger(edition.championshipWeek) &&
      edition.startWeek >= 1 &&
      edition.regularSeasonEndWeek >= edition.startWeek &&
      edition.championshipWeek ===
        edition.regularSeasonEndWeek + 3 &&
      edition.championshipWeek <=
        (edition.season === 2020 ? 17 : 18),
      "Invalid season calendar."
    );

    const managers = new Map<
      string,
      ManagerSuperlativeEdition["managers"][number]
    >();

    for (const manager of edition.managers) {
      requireCondition(
        nonempty(manager.managerId) &&
        nonempty(manager.managerName) &&
        nonempty(manager.teamName) &&
        !managers.has(manager.managerId),
        "Invalid or duplicate manager."
      );

      managers.set(
        manager.managerId,
        manager
      );
    }

    requireCondition(
      managers.size >= 8 &&
      managers.size % 2 === 0,
      "Incomplete manager coverage."
    );

    requireCondition(
      edition.superlatives.length ===
        MANAGER_SUPERLATIVE_CATEGORIES.length,
      "Incomplete superlative categories."
    );

    const categoryIds = new Set<string>();

    const regularWeeks =
      edition.regularSeasonEndWeek -
      edition.startWeek + 1;

    for (const award of edition.superlatives) {
      const definition =
        MANAGER_SUPERLATIVE_CATEGORIES.find(
          category => category.id === award.id
        );

      requireCondition(
        definition !== undefined &&
        !categoryIds.has(award.id),
        "Unknown or duplicate superlative."
      );

      categoryIds.add(award.id);

      requireCondition(
        award.name === definition.name &&
        award.description === definition.description &&
        award.unit === definition.unit &&
        award.scope === definition.scope,
        "Superlative definition mismatch."
      );

      requireCondition(
        award.status === "calculated" ||
        award.status === "unavailable",
        "Invalid superlative status."
      );

      requireCondition(
        Array.isArray(award.winners),
        "Invalid recipient collection."
      );

      if (award.status === "unavailable") {
        requireCondition(
          award.winners.length === 0,
          "Unavailable category contains winners."
        );

        continue;
      }

      requireCondition(
        award.winners.length > 0,
        "Calculated category has no winners."
      );

      const identities = new Set<string>();

      const winningValue =
        award.winners[0].value;

      for (const winner of award.winners) {
        const manager =
          managers.get(winner.managerId);

        requireCondition(
          manager !== undefined &&
          manager.managerName === winner.managerName &&
          nonempty(winner.teamName),
          "Invalid superlative recipient."
        );

        requireCondition(
          Number.isFinite(winner.value) &&
          winner.value === winningValue,
          "Invalid or inconsistent shared winning value."
        );

        const identity =
          winnerIdentity(winner);

        requireCondition(
          !identities.has(identity),
          "Duplicate superlative recipient."
        );

        identities.add(identity);

        if (definition.scope === "combined") {
          requireCondition(
            winner.week !== undefined &&
            Number.isInteger(winner.week) &&
            winner.week >= edition.startWeek &&
            winner.week <= edition.championshipWeek,
            "Invalid matchup record week."
          );

          requireCondition(
            typeof winner.isPlayoffs === "boolean" &&
            winner.isPlayoffs ===
              (
                winner.week >
                edition.regularSeasonEndWeek
              ),
            "Invalid matchup phase."
          );

          requireCondition(
            winner.opponentManagerId !== undefined &&
            managers.has(winner.opponentManagerId) &&
            winner.opponentManagerId !== winner.managerId &&
            nonempty(winner.opponentTeamName),
            "Invalid matchup opponent."
          );

          requireCondition(
            winner.value >= 0,
            "Invalid victory margin."
          );
        } else {
          requireCondition(
            winner.week === undefined &&
            winner.opponentManagerId === undefined &&
            winner.opponentTeamName === undefined &&
            winner.isPlayoffs === undefined,
            "Unexpected matchup details."
          );
        }

        if (definition.unit === "%") {
          requireCondition(
            winner.value >= 0 &&
            winner.value <= 100,
            "Invalid winning percentage."
          );
        }

        if (
          definition.unit === "games" ||
          definition.unit === "trophies"
        ) {
          requireCondition(
            Number.isInteger(winner.value) &&
            winner.value >= 0 &&
            winner.value <= regularWeeks,
            "Invalid regular-season count."
          );
        }

        if (definition.unit === "games") {
          requireCondition(
            winner.value > 0,
            "A streak must contain at least one game."
          );
        }
      }
    }

    return {
      valid: true,
      issues: [] as string[],
    };
  } catch (error) {
    return {
      valid: false,
      issues: [
        error instanceof Error
          ? error.message
          : "Manager collection validation failed.",
      ],
    };
  }
}

export function formatManagerSuperlativeValue(
  value: number,
  unit: string
) {
  if (unit === "%") {
    return `${value.toFixed(2)}%`;
  }

  if (
    unit === "games" ||
    unit === "trophies"
  ) {
    return String(value);
  }

  return value.toFixed(2);
}

export function buildManagerSuperlativeCollection(
  editions: readonly ManagerSuperlativeEdition[],
  filters: ManagerCollectionFilters = {}
) {
  const seasonCounts = new Map<number, number>();

  for (const edition of editions) {
    seasonCounts.set(
      edition.season,
      (seasonCounts.get(edition.season) ?? 0) + 1
    );
  }

  const accepted: ManagerSuperlativeEdition[] = [];

  const rejectedSeasons = new Set<number>();

  for (const edition of editions) {
    if (
      seasonCounts.get(edition.season) !== 1 ||
      !validateManagerSuperlativeEdition(edition).valid
    ) {
      rejectedSeasons.add(edition.season);
      continue;
    }

    accepted.push(edition);
  }

  accepted.sort(
    (a, b) => b.season - a.season
  );

  const directory = new Map<string, string>();

  for (const edition of accepted) {
    for (const manager of edition.managers) {
      if (!directory.has(manager.managerId)) {
        directory.set(
          manager.managerId,
          manager.managerName
        );
      }
    }
  }

  const selectedEditions =
    accepted.filter(
      edition =>
        filters.season === undefined ||
        filters.season === "all" ||
        edition.season === filters.season
    );

  const categories =
    MANAGER_SUPERLATIVE_CATEGORIES.filter(
      category =>
        (
          !filters.categoryId ||
          filters.categoryId === "all" ||
          category.id === filters.categoryId
        ) &&
        (
          !filters.scope ||
          filters.scope === "all" ||
          category.scope === filters.scope
        )
    );

  const categoryIds = new Set<string>(
    categories.map(category => category.id)
  );

  const entries = selectedEditions.flatMap(
    edition =>
      edition.superlatives
        .filter(
          award => categoryIds.has(award.id)
        )
        .map(award => ({
          season: edition.season,
          id: award.id,
          name: award.name,
          description: award.description,
          unit: award.unit,
          scope: award.scope,
          status: award.status,

          shared:
            award.winners.length > 1,

          winners:
            award.winners
              .filter(
                winner =>
                  !filters.managerId ||
                  filters.managerId === "all" ||
                  winner.managerId === filters.managerId
              )
              .map(winner => ({
                ...winner,
              }))
              .sort(
                (a, b) =>
                  a.managerId.localeCompare(
                    b.managerId
                  ) ||
                  (a.week ?? 0) -
                    (b.week ?? 0)
              ),
        }))
  ).filter(
    entry =>
      !filters.managerId ||
      filters.managerId === "all" ||
      entry.winners.length > 0
  );

  entries.sort(
    (a, b) =>
      b.season - a.season ||
      MANAGER_SUPERLATIVE_CATEGORIES.findIndex(
        category => category.id === a.id
      ) -
      MANAGER_SUPERLATIVE_CATEGORIES.findIndex(
        category => category.id === b.id
      )
  );

  const achievementIdentities =
    new Set<string>();

  let totalRecordEntries = 0;

  for (const entry of entries) {
    for (const winner of entry.winners) {
      achievementIdentities.add(
        JSON.stringify([
          entry.season,
          entry.id,
          winner.managerId,
        ])
      );

      totalRecordEntries++;
    }
  }

  return {
    policyVersion:
      MANAGER_COLLECTION_POLICY.version,

    availableSeasons:
      accepted.map(
        edition => edition.season
      ),

    rejectedSeasons:
      [...rejectedSeasons].sort(
        (a, b) => b - a
      ),

    selectedSeasonCount:
      selectedEditions.length,

    categories,

    managers:
      [...directory.entries()]
        .map(([managerId, managerName]) => ({
          managerId,
          managerName,
        }))
        .sort(
          (a, b) =>
            a.managerName.localeCompare(
              b.managerName
            ) ||
            a.managerId.localeCompare(
              b.managerId
            )
        ),

    entries,

    totalAchievements:
      achievementIdentities.size,

    totalRecordEntries,

    yahooRequests: 0,
    databaseWrites: 0,
    aiRequests: 0,
    emailsSent: 0,
  };
}