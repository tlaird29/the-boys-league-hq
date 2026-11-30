export type TrophyType = "goat" | "bum";

export type TrophyPhase =
  | "all"
  | "regular"
  | "playoffs";

export type WeeklyTrophy = {
  week: number;
  trophyType: TrophyType;
  managerId: string;
  managerName: string;
  teamName: string;
  score: number;
  isPlayoffs: boolean;
};

export type TrophyManager = {
  managerId: string;
  managerName: string;
  teamName: string;
  regularSeasonGoatTrophies: number;
  regularSeasonBumTrophies: number;
  playoffGoatTrophies: number;
  playoffBumTrophies: number;
};

export type TrophyWeek = {
  week: number;
  isPlayoffs: boolean;
  teamCount: number;
  highestScore: number;
  lowestScore: number;
};

export type WeeklyTrophyEdition = {
  season: number;
  seasonComplete: boolean;
  historicalCoverageVerified: boolean;
  publicationAuthorized: boolean;
  startWeek: number;
  regularSeasonEndWeek: number;
  championshipWeek: number;
  managers: readonly TrophyManager[];
  weeks: readonly TrophyWeek[];
  weeklyTrophies: readonly WeeklyTrophy[];
};

export type TrophyHistoryEntry =
  WeeklyTrophy & {
    season: number;
    shared: boolean;
  };

export const WEEKLY_TROPHY_POLICY = {
  version: "1.0.0",
  minimumSeason: 2020,
  sharedTrophies: true,
  annualTrophiesRegularSeasonOnly: true,
  includeConsolationGames: false,
  productionRetrievalEnabled: false,
  automaticPublicationEnabled: false,
} as const;

function requireCondition(
  condition: boolean,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function validName(value: unknown) {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function validCount(value: number) {
  return (
    Number.isInteger(value) &&
    value >= 0
  );
}

export function validateTrophyEdition(
  edition: WeeklyTrophyEdition
) {
  try {
    requireCondition(
      Number.isInteger(edition.season) &&
      edition.season >= 2020 &&
      edition.season <= 2100,
      "Invalid trophy season."
    );

    requireCondition(
      edition.seasonComplete === true &&
      edition.historicalCoverageVerified === true &&
      edition.publicationAuthorized === true,
      "Season publication requirements are incomplete."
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
      "Invalid trophy calendar."
    );

    const managers = new Map<
      string,
      TrophyManager
    >();

    for (const manager of edition.managers) {
      requireCondition(
        validName(manager.managerId) &&
        validName(manager.managerName) &&
        validName(manager.teamName) &&
        !managers.has(manager.managerId),
        "Invalid or duplicate manager."
      );

      requireCondition(
        [
          manager.regularSeasonGoatTrophies,
          manager.regularSeasonBumTrophies,
          manager.playoffGoatTrophies,
          manager.playoffBumTrophies,
        ].every(validCount),
        "Invalid manager trophy totals."
      );

      managers.set(
        manager.managerId,
        manager
      );
    }

    requireCondition(
      managers.size >= 8 &&
      managers.size % 2 === 0,
      "Invalid manager coverage."
    );

    const weeks = new Map<
      number,
      TrophyWeek
    >();

    for (const week of edition.weeks) {
      requireCondition(
        Number.isInteger(week.week) &&
        week.week >= edition.startWeek &&
        week.week <= edition.championshipWeek &&
        !weeks.has(week.week),
        "Invalid or duplicate trophy week."
      );

      const expectedPlayoffs =
        week.week >
        edition.regularSeasonEndWeek;

      const playoffRound =
        week.week -
        edition.regularSeasonEndWeek;

      const expectedTeams =
        expectedPlayoffs
          ? 16 / Math.pow(2, playoffRound)
          : managers.size;

      requireCondition(
        week.isPlayoffs === expectedPlayoffs &&
        week.teamCount === expectedTeams,
        "Invalid weekly team coverage."
      );

      requireCondition(
        Number.isFinite(week.highestScore) &&
        Number.isFinite(week.lowestScore) &&
        week.highestScore >= week.lowestScore,
        "Invalid weekly score range."
      );

      weeks.set(week.week, week);
    }

    for (
      let week = edition.startWeek;
      week <= edition.championshipWeek;
      week++
    ) {
      requireCondition(
        weeks.has(week),
        `Missing trophy week ${week}.`
      );
    }

    const identities = new Set<string>();

    for (
      const trophy of edition.weeklyTrophies
    ) {
      const week = weeks.get(trophy.week);

      const manager =
        managers.get(trophy.managerId);

      requireCondition(
        week !== undefined &&
        manager !== undefined,
        "Unknown trophy week or manager."
      );

      requireCondition(
        trophy.trophyType === "goat" ||
        trophy.trophyType === "bum",
        "Invalid trophy type."
      );

      requireCondition(
        trophy.managerName ===
          manager.managerName &&
        validName(trophy.teamName),
        "Invalid trophy recipient."
      );

      requireCondition(
        trophy.isPlayoffs === week.isPlayoffs,
        "Trophy phase mismatch."
      );

      const expectedScore =
        trophy.trophyType === "goat"
          ? week.highestScore
          : week.lowestScore;

      requireCondition(
        Number.isFinite(trophy.score) &&
        trophy.score === expectedScore,
        "Trophy score mismatch."
      );

      const identity = JSON.stringify([
        trophy.week,
        trophy.trophyType,
        trophy.managerId,
      ]);

      requireCondition(
        !identities.has(identity),
        "Duplicate weekly trophy."
      );

      identities.add(identity);
    }

    for (const week of weeks.values()) {
      const goats =
        edition.weeklyTrophies.filter(
          trophy =>
            trophy.week === week.week &&
            trophy.trophyType === "goat"
        );

      const bums =
        edition.weeklyTrophies.filter(
          trophy =>
            trophy.week === week.week &&
            trophy.trophyType === "bum"
        );

      requireCondition(
        goats.length > 0 &&
        bums.length > 0 &&
        goats.length <= week.teamCount &&
        bums.length <= week.teamCount,
        "Missing or excessive weekly trophies."
      );

      const goatIds = new Set(
        goats.map(trophy => trophy.managerId)
      );

      const bumIds = new Set(
        bums.map(trophy => trophy.managerId)
      );

      if (
        week.highestScore === week.lowestScore
      ) {
        requireCondition(
          goats.length === week.teamCount &&
          bums.length === week.teamCount &&
          [...goatIds].every(
            id => bumIds.has(id)
          ),
          "All-team scoring tie is incomplete."
        );
      } else {
        requireCondition(
          goats.length + bums.length <=
            week.teamCount &&
          [...goatIds].every(
            id => !bumIds.has(id)
          ),
          "Conflicting weekly trophy recipients."
        );
      }
    }

    for (const manager of managers.values()) {
      function count(
        type: TrophyType,
        playoffs: boolean
      ) {
        return edition.weeklyTrophies.filter(
          trophy =>
            trophy.managerId ===
              manager.managerId &&
            trophy.trophyType === type &&
            trophy.isPlayoffs === playoffs
        ).length;
      }

      requireCondition(
        count("goat", false) ===
          manager.regularSeasonGoatTrophies &&
        count("bum", false) ===
          manager.regularSeasonBumTrophies &&
        count("goat", true) ===
          manager.playoffGoatTrophies &&
        count("bum", true) ===
          manager.playoffBumTrophies,
        "Manager trophy totals do not reconcile."
      );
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
          : "Trophy validation failed.",
      ],
    };
  }
}

export type TrophyCollectionFilters = {
  season?: number | "all";
  phase?: TrophyPhase;
  managerId?: string | "all";
  trophyType?: TrophyType | "all";
};

export function buildWeeklyTrophyCollection(
  editions: readonly WeeklyTrophyEdition[],
  filters: TrophyCollectionFilters = {}
) {
  const seasonCounts =
    new Map<number, number>();

  for (const edition of editions) {
    seasonCounts.set(
      edition.season,
      (seasonCounts.get(edition.season) ?? 0) + 1
    );
  }

  const accepted: WeeklyTrophyEdition[] = [];

  const rejectedSeasons = new Set<number>();

  for (const edition of editions) {
    if (
      seasonCounts.get(edition.season) !== 1 ||
      !validateTrophyEdition(edition).valid
    ) {
      rejectedSeasons.add(edition.season);
      continue;
    }

    accepted.push(edition);
  }

  accepted.sort(
    (a, b) => b.season - a.season
  );

  const history: TrophyHistoryEntry[] =
    accepted.flatMap(edition =>
      edition.weeklyTrophies.map(trophy => ({
        season: edition.season,
        week: trophy.week,
        trophyType: trophy.trophyType,
        managerId: trophy.managerId,
        managerName: trophy.managerName,
        teamName: trophy.teamName,
        score: trophy.score,
        isPlayoffs: trophy.isPlayoffs,

        shared:
          edition.weeklyTrophies.filter(
            other =>
              other.week === trophy.week &&
              other.trophyType ===
                trophy.trophyType
          ).length > 1,
      }))
    );

  const managerDirectory =
    new Map<string, string>();

  for (const edition of accepted) {
    for (const manager of edition.managers) {
      if (
        !managerDirectory.has(manager.managerId)
      ) {
        managerDirectory.set(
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

  const scopedHistory = history.filter(
    trophy =>
      (
        filters.season === undefined ||
        filters.season === "all" ||
        trophy.season === filters.season
      ) &&
      (
        filters.phase === undefined ||
        filters.phase === "all" ||
        (
          filters.phase === "playoffs" &&
          trophy.isPlayoffs
        ) ||
        (
          filters.phase === "regular" &&
          !trophy.isPlayoffs
        )
      )
  );

  const visibleHistory =
    scopedHistory.filter(
      trophy =>
        (
          filters.managerId === undefined ||
          filters.managerId === "all" ||
          trophy.managerId === filters.managerId
        ) &&
        (
          filters.trophyType === undefined ||
          filters.trophyType === "all" ||
          trophy.trophyType === filters.trophyType
        )
    ).sort(
      (a, b) =>
        b.season - a.season ||
        b.week - a.week ||
        b.trophyType.localeCompare(a.trophyType) ||
        a.managerId.localeCompare(b.managerId)
    );

  const selectedManagerIds = new Set(
    selectedEditions.flatMap(
      edition =>
        edition.managers.map(
          manager => manager.managerId
        )
    )
  );

  const managerTotals =
    [...selectedManagerIds].map(managerId => {
      const trophies =
        scopedHistory.filter(
          trophy =>
            trophy.managerId === managerId
        );

      return {
        managerId,

        managerName:
          managerDirectory.get(managerId) ??
          managerId,

        goats: trophies.filter(
          trophy =>
            trophy.trophyType === "goat"
        ).length,

        bums: trophies.filter(
          trophy =>
            trophy.trophyType === "bum"
        ).length,
      };
    });

  function leaderboard(type: TrophyType) {
    const field =
      type === "goat" ? "goats" : "bums";

    const sorted = [...managerTotals].sort(
      (a, b) =>
        b[field] - a[field] ||
        a.managerName.localeCompare(
          b.managerName
        ) ||
        a.managerId.localeCompare(
          b.managerId
        )
    );

    return sorted.map((manager, index) => ({
      ...manager,

      rank:
        sorted.findIndex(
          other =>
            other[field] === manager[field]
        ) + 1,

      trophyCount: manager[field],
    }));
  }

  return {
    policyVersion:
      WEEKLY_TROPHY_POLICY.version,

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
            )
        ),

    history: visibleHistory,

    goatCount: visibleHistory.filter(
      trophy =>
        trophy.trophyType === "goat"
    ).length,

    bumCount: visibleHistory.filter(
      trophy =>
        trophy.trophyType === "bum"
    ).length,

    goatLeaderboard: leaderboard("goat"),

    bumLeaderboard: leaderboard("bum"),

    yahooRequests: 0,
    databaseWrites: 0,
    aiRequests: 0,
    emailsSent: 0,
  };
}