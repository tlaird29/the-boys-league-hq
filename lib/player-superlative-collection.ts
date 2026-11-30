import {
  RECORD_POSITIONS,
} from "./player-record-types";

import {
  PLAYER_SUPERLATIVE_POLICY,
  type PlayerSuperlative,
  type PlayerSuperlativeWinner,
} from "./player-season-superlatives";

export const PLAYER_COLLECTION_POLICY = {
  version: "1.0.0",
  minimumSeason: 2020,
  productionRetrievalEnabled: false,
  automaticPublicationEnabled: false,
} as const;

export const PLAYER_SUPERLATIVE_CATEGORIES = [
  ...RECORD_POSITIONS.map(position => ({
    id: `highest-scoring-${position.toLowerCase()}`,
    name: `Highest-Scoring ${position}`,
    description:
      "Most combined starting-lineup points at this position.",
    unit: "points",
    scope: "combined" as const,
    position,
    icon: "🏈",
  })),
  {
    id: "highest-scoring-player",
    name: "Highest-Scoring Fantasy Player",
    description:
      "Most starting-lineup points across the regular season and championship playoffs.",
    unit: "points",
    scope: "combined" as const,
    position: null,
    icon: "🏆",
  },
  {
    id: "best-weekly-performance",
    name: "Best Individual Weekly Performance",
    description:
      "Highest single-week starting-lineup score.",
    unit: "points",
    scope: "combined" as const,
    position: null,
    icon: "🔥",
  },
  {
    id: "best-playoff-performer",
    name: "Best Playoff Performer",
    description:
      "Most starting-lineup points during championship playoffs.",
    unit: "points",
    scope: "playoffs" as const,
    position: null,
    icon: "👑",
  },
  {
    id: "most-consistent-player",
    name: "Most Consistent Player",
    description:
      "Lowest relative scoring variation among players with at least eight regular-season starts and a positive scoring average.",
    unit: "% scoring variation",
    scope: "regular-season" as const,
    position: null,
    icon: "🎯",
  },
];

export type PlayerSuperlativeEdition = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  playerCoverageVerified: boolean;
  publicationAuthorized: boolean;

  startWeek: number;
  regularSeasonEndWeek: number;
  championshipWeek: number;

  managers: readonly {
    managerId: string;
    managerName: string;
    teamName: string;
  }[];

  superlatives: readonly PlayerSuperlative[];
};

export type PlayerCollectionFilters = {
  season?: number | "all";
  managerId?: string;
  playerId?: string;
  categoryId?: string;
  position?: string;
  scope?:
    | "all"
    | "regular-season"
    | "playoffs"
    | "combined";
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

function uniqueStrings(
  values: unknown
): values is string[] {
  return (
    Array.isArray(values) &&
    values.length > 0 &&
    values.every(nonempty) &&
    new Set(values).size === values.length
  );
}

function winnerKey(
  winner: PlayerSuperlativeWinner
) {
  return JSON.stringify([
    winner.playerId,
    winner.week ?? null,
  ]);
}

export function validatePlayerSuperlativeEdition(
  edition: PlayerSuperlativeEdition
) {
  try {
    requireCondition(
      Number.isInteger(edition.season) &&
      edition.season >=
        PLAYER_COLLECTION_POLICY.minimumSeason &&
      edition.season <= 2100,
      "Invalid season."
    );

    requireCondition(
      edition.seasonComplete === true &&
      edition.historicalCoverageVerified === true &&
      edition.playerCoverageVerified === true &&
      edition.publicationAuthorized === true,
      "Player publication requirements are incomplete."
    );

    requireCondition(
      Number.isInteger(edition.startWeek) &&
      Number.isInteger(edition.regularSeasonEndWeek) &&
      Number.isInteger(edition.championshipWeek) &&
      edition.startWeek >= 1 &&
      edition.regularSeasonEndWeek >=
        edition.startWeek &&
      edition.championshipWeek ===
        edition.regularSeasonEndWeek + 3 &&
      edition.championshipWeek <=
        (edition.season === 2020 ? 17 : 18),
      "Invalid season calendar."
    );

    const regularWeeks =
      edition.regularSeasonEndWeek -
      edition.startWeek + 1;

    const combinedWeeks =
      edition.championshipWeek -
      edition.startWeek + 1;

    const managers = new Map<
      string,
      PlayerSuperlativeEdition["managers"][number]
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
        PLAYER_SUPERLATIVE_CATEGORIES.length,
      "Incomplete player superlative categories."
    );

    const categoryIds = new Set<string>();

    for (const award of edition.superlatives) {
      const definition =
        PLAYER_SUPERLATIVE_CATEGORIES.find(
          category => category.id === award.id
        );

      requireCondition(
        definition !== undefined &&
        !categoryIds.has(award.id),
        "Unknown or duplicate player category."
      );

      categoryIds.add(award.id);

      requireCondition(
        award.name === definition.name &&
        award.description === definition.description &&
        award.unit === definition.unit &&
        award.scope === definition.scope,
        "Player category definition mismatch."
      );

      requireCondition(
        award.status === "calculated" ||
        award.status === "unavailable",
        "Invalid player superlative status."
      );

      requireCondition(
        Array.isArray(award.winners),
        "Invalid player winner collection."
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

      const winningValue =
        award.winners[0].value;

      const identities = new Set<string>();

      for (const winner of award.winners) {
        requireCondition(
          nonempty(winner.playerId) &&
          nonempty(winner.playerName) &&
          RECORD_POSITIONS.some(
            position =>
              position === winner.position
          ),
          "Invalid player identity."
        );

        requireCondition(
          definition.position === null ||
          winner.position === definition.position,
          "Player position does not match category."
        );

        requireCondition(
          Number.isFinite(winner.value) &&
          winner.value === winningValue,
          "Invalid or inconsistent shared winning value."
        );

        requireCondition(
          uniqueStrings(winner.managerIds) &&
          winner.managerIds.every(
            managerId => managers.has(managerId)
          ),
          "Invalid player manager attribution."
        );

        requireCondition(
          uniqueStrings(winner.fantasyTeamNames),
          "Invalid historical fantasy team names."
        );

        const maximumStarts =
          award.scope === "regular-season"
            ? regularWeeks
            : award.scope === "playoffs"
              ? 3
              : combinedWeeks;

        requireCondition(
          Number.isInteger(winner.starts) &&
          winner.starts >= 1 &&
          winner.starts <= maximumStarts,
          "Invalid player starting-lineup count."
        );

        requireCondition(
          winner.managerIds.length <=
            winner.starts &&
          winner.fantasyTeamNames.length <=
            winner.starts,
          "Attribution exceeds recorded starts."
        );

        if (
          award.id === "best-weekly-performance"
        ) {
          requireCondition(
            winner.starts === 1 &&
            winner.managerIds.length === 1 &&
            winner.fantasyTeamNames.length === 1 &&
            winner.week !== undefined &&
            Number.isInteger(winner.week) &&
            winner.week >= edition.startWeek &&
            winner.week <= edition.championshipWeek,
            "Invalid weekly performance record."
          );
        } else {
          requireCondition(
            winner.week === undefined,
            "Unexpected week on season award."
          );
        }

        if (
          award.id === "most-consistent-player"
        ) {
          requireCondition(
            winner.starts >=
              PLAYER_SUPERLATIVE_POLICY
                .minimumConsistencyStarts &&
            winner.value >= 0,
            "Invalid consistency result."
          );
        }

        const identity = winnerKey(winner);

        requireCondition(
          !identities.has(identity),
          "Duplicate player winner."
        );

        identities.add(identity);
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
          : "Player collection validation failed.",
      ],
    };
  }
}

export function formatPlayerSuperlativeValue(
  value: number,
  unit: string
) {
  return unit === "% scoring variation"
    ? `${value.toFixed(2)}%`
    : value.toFixed(2);
}

export function buildPlayerSuperlativeCollection(
  editions: readonly PlayerSuperlativeEdition[],
  filters: PlayerCollectionFilters = {}
) {
  const counts = new Map<number, number>();

  for (const edition of editions) {
    counts.set(
      edition.season,
      (counts.get(edition.season) ?? 0) + 1
    );
  }

  const accepted: PlayerSuperlativeEdition[] = [];
  const rejected = new Set<number>();

  for (const edition of editions) {
    if (
      counts.get(edition.season) !== 1 ||
      !validatePlayerSuperlativeEdition(
        edition
      ).valid
    ) {
      rejected.add(edition.season);
      continue;
    }

    accepted.push(edition);
  }

  accepted.sort(
    (a, b) => b.season - a.season
  );

  const managerDirectory =
    new Map<string, string>();

  const playerDirectory =
    new Map<
      string,
      {
        playerId: string;
        playerName: string;
      }
    >();

  for (const edition of accepted) {
    for (const manager of edition.managers) {
      if (
        !managerDirectory.has(
          manager.managerId
        )
      ) {
        managerDirectory.set(
          manager.managerId,
          manager.managerName
        );
      }
    }

    for (const award of edition.superlatives) {
      for (const winner of award.winners) {
        if (
          !playerDirectory.has(
            winner.playerId
          )
        ) {
          playerDirectory.set(
            winner.playerId,
            {
              playerId: winner.playerId,
              playerName: winner.playerName,
            }
          );
        }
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
    PLAYER_SUPERLATIVE_CATEGORIES.filter(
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
        ) &&
        (
          !filters.position ||
          filters.position === "all" ||
          category.position === null ||
          category.position === filters.position
        )
    );

  const categoryIds = new Set(
    categories.map(category => category.id)
  );

  const hasWinnerFilter =
    Boolean(
      filters.managerId &&
      filters.managerId !== "all"
    ) ||
    Boolean(
      filters.playerId &&
      filters.playerId !== "all"
    ) ||
    Boolean(
      filters.position &&
      filters.position !== "all"
    );

  const entries = selectedEditions.flatMap(
    edition => {
      const managers = new Map(
        edition.managers.map(
          manager => [
            manager.managerId,
            manager.managerName,
          ] as const
        )
      );

      return edition.superlatives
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

          shared: award.winners.length > 1,

          winners: award.winners
            .filter(
              winner =>
                (
                  !filters.managerId ||
                  filters.managerId === "all" ||
                  winner.managerIds.includes(
                    filters.managerId
                  )
                ) &&
                (
                  !filters.playerId ||
                  filters.playerId === "all" ||
                  winner.playerId ===
                    filters.playerId
                ) &&
                (
                  !filters.position ||
                  filters.position === "all" ||
                  winner.position ===
                    filters.position
                )
            )
            .map(winner => ({
              ...winner,

              managerIds: [
                ...winner.managerIds,
              ],

              fantasyTeamNames: [
                ...winner.fantasyTeamNames,
              ],

              managerNames:
                winner.managerIds.map(
                  id => managers.get(id)!
                ),
            }))
            .sort(
              (a, b) =>
                a.playerId.localeCompare(
                  b.playerId
                ) ||
                (a.week ?? 0) -
                  (b.week ?? 0)
            ),
        }));
    }
  ).filter(
    entry =>
      !hasWinnerFilter ||
      entry.winners.length > 0
  );

  entries.sort(
    (a, b) =>
      b.season - a.season ||
      PLAYER_SUPERLATIVE_CATEGORIES.findIndex(
        category => category.id === a.id
      ) -
      PLAYER_SUPERLATIVE_CATEGORIES.findIndex(
        category => category.id === b.id
      )
  );

  const achievements = new Set<string>();
  const uniquePlayers = new Set<string>();

  let totalRecordEntries = 0;

  for (const entry of entries) {
    for (const winner of entry.winners) {
      achievements.add(
        JSON.stringify([
          entry.season,
          entry.id,
          winner.playerId,
        ])
      );

      uniquePlayers.add(winner.playerId);

      totalRecordEntries++;
    }
  }

  return {
    policyVersion:
      PLAYER_COLLECTION_POLICY.version,

    availableSeasons:
      accepted.map(
        edition => edition.season
      ),

    rejectedSeasons:
      [...rejected].sort(
        (a, b) => b - a
      ),

    selectedSeasonCount:
      selectedEditions.length,

    categories,

    managers:
      [...managerDirectory.entries()]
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

    players:
      [...playerDirectory.values()]
        .sort(
          (a, b) =>
            a.playerName.localeCompare(
              b.playerName
            ) ||
            a.playerId.localeCompare(
              b.playerId
            )
        ),

    entries,

    totalAchievements:
      achievements.size,

    totalRecordEntries,

    uniqueWinningPlayers:
      uniquePlayers.size,

    yahooRequests: 0,
    databaseWrites: 0,
    aiRequests: 0,
    emailsSent: 0,
  };
}