import {
  RECORD_POSITIONS,
  type RecordPosition,
  type PlayerWeekPerformance,
} from "./player-record-types";

import {
  calculatePlayerSeasonRecords,
} from "./player-season-records";

import {
  calculateSeasonAwardStatistics,
} from "./season-award-statistics";

import type {
  SeasonAwardsInput,
} from "./season-awards";

export const PLAYER_SUPERLATIVE_POLICY = {
  version: "1.0.0",

  startingLineupsOnly: true,

  includeConsolationGames: false,

  combineTradedPlayerContributions: true,

  minimumConsistencyStarts: 8,

  sharedWinners: true,

  automaticPublicationEnabled: false,
} as const;

export type PlayerSuperlativeWinner = {
  playerId: string;
  playerName: string;
  position: RecordPosition;

  managerIds: string[];
  fantasyTeamNames: string[];

  value: number;
  starts: number;

  week?: number;
};

export type PlayerSuperlative = {
  id: string;
  name: string;
  description: string;
  unit: string;
  scope: "regular-season" | "playoffs" | "combined";
  status: "calculated" | "unavailable";
  winners: PlayerSuperlativeWinner[];
};

export type PlayerSuperlativeInput = {
  seasonInput: SeasonAwardsInput;

  performances:
    readonly PlayerWeekPerformance[];

  playerCoverageVerified: boolean;
};

type PlayerGroup = {
  playerId: string;
  playerName: string;
  position: RecordPosition;
  rows: PlayerWeekPerformance[];
};

function round(value: number) {
  return Math.round(value * 100) / 100;
}

function total(
  rows: readonly PlayerWeekPerformance[]
) {
  return round(
    rows.reduce(
      (sum, row) => sum + row.points,
      0
    )
  );
}

function standardDeviation(
  rows: readonly PlayerWeekPerformance[]
) {
  const average =
    rows.reduce(
      (sum, row) => sum + row.points,
      0
    ) / rows.length;

  const variance =
    rows.reduce(
      (sum, row) =>
        sum +
        Math.pow(
          row.points - average,
          2
        ),
      0
    ) / rows.length;

  return Math.sqrt(variance);
}

export function calculatePlayerSeasonSuperlatives(
  input: PlayerSuperlativeInput
) {
  const season =
    input.seasonInput.season;

  const superlatives:
    PlayerSuperlative[] = [];

  function result(
    verified: boolean,
    issues: string[],
    performancesCounted = 0
  ) {
    return {
      season,

      policyVersion:
        PLAYER_SUPERLATIVE_POLICY.version,

      verified,

      issues,

      performancesCounted,

      superlatives:
        verified ? superlatives : [],

      totalSuperlatives:
        verified ? superlatives.length : 0,

      readyForPublication: false,

      yahooRequests: 0,
      aiRequests: 0,
      databaseWrites: 0,
      emailsSent: 0,
    };
  }

  const statistics =
    calculateSeasonAwardStatistics(
      input.seasonInput
    );

  if (!statistics.verified) {
    return result(
      false,
      statistics.issues
    );
  }

  if (!input.playerCoverageVerified) {
    return result(false, [
      "Complete player lineup coverage has not been verified.",
    ]);
  }

  const rows =
    input.performances
      .filter(
        row =>
          row.season === season &&
          row.started !== false &&
          row.isConsolation !== true
      )
      .sort(
        (a, b) =>
          a.week - b.week ||
          a.playerId.localeCompare(
            b.playerId
          )
      );

  if (rows.length === 0) {
    return result(false, [
      "No verified starting-lineup performances supplied.",
    ]);
  }

  const validation =
    calculatePlayerSeasonRecords(
      rows,
      [season],
      1
    );

  if (!validation.verified) {
    return result(
      false,
      validation.issues
    );
  }

  if (
    validation.performancesCounted !==
    rows.length
  ) {
    return result(false, [
      "Player records contain excluded or unidentified managers.",
    ]);
  }

  const matchupTeams =
    new Map<
      string,
      {
        points: number;
        isPlayoffs: boolean;
      }
    >();

  for (
    const game
    of input.seasonInput.games
  ) {
    if (game.season !== season) {
      continue;
    }

    for (
      const team
      of [game.a, game.b]
    ) {
      matchupTeams.set(
        JSON.stringify([
          game.week,
          team.managerId,
        ]),

        {
          points: team.points,
          isPlayoffs: game.isPlayoffs,
        }
      );
    }
  }

  const lineupTotals =
    new Map<string, number>();

  const groups =
    new Map<string, PlayerGroup>();

  for (const row of rows) {
    const key =
      JSON.stringify([
        row.week,
        row.managerId,
      ]);

    const matchup =
      matchupTeams.get(key);

    if (
      !matchup ||
      matchup.isPlayoffs !==
        row.isPlayoffs
    ) {
      return result(false, [
        "Player performance does not match an official season matchup.",
      ]);
    }

    lineupTotals.set(
      key,
      (lineupTotals.get(key) ?? 0) +
        row.points
    );

    let group =
      groups.get(row.playerId);

    if (!group) {
      group = {
        playerId: row.playerId,

        playerName: row.playerName,

        position: row.position,

        rows: [],
      };

      groups.set(
        row.playerId,
        group
      );
    }

    group.playerName =
      row.playerName;

    group.rows.push(row);
  }

  for (
    const [key, matchup]
    of matchupTeams
  ) {
    const lineupTotal =
      lineupTotals.get(key);

    if (
      lineupTotal === undefined ||
      Math.abs(
        round(lineupTotal) -
          round(matchup.points)
      ) > 0.01000001
    ) {
      return result(false, [
        "Starting-lineup points do not reconcile with official team scores.",
      ]);
    }
  }

  function winner(
    group: PlayerGroup,
    selectedRows:
      readonly PlayerWeekPerformance[],
    value: number,
    week?: number
  ): PlayerSuperlativeWinner {
    return {
      playerId: group.playerId,

      playerName: group.playerName,

      position: group.position,

      managerIds: [
        ...new Set(
          selectedRows.map(
            row => row.managerId
          )
        ),
      ].sort(),

      fantasyTeamNames: [
        ...new Set(
          selectedRows.map(
            row => row.fantasyTeamName
          )
        ),
      ].sort(),

      value: round(value),

      starts: selectedRows.length,

      ...(week === undefined
        ? {}
        : { week }),
    };
  }

  function add(
    id: string,
    name: string,
    description: string,
    unit: string,
    scope: PlayerSuperlative["scope"],
    candidates: PlayerSuperlativeWinner[],
    direction: "highest" | "lowest" = "highest"
  ) {
    const values =
      candidates.map(row => row.value);

    const target =
      direction === "highest"
        ? Math.max(...values)
        : Math.min(...values);

    const winners =
      candidates
        .filter(
          row => row.value === target
        )
        .sort(
          (a, b) =>
            a.playerId.localeCompare(
              b.playerId
            ) ||
            (a.week ?? 0) -
              (b.week ?? 0)
        );

    superlatives.push({
      id,
      name,
      description,
      unit,
      scope,

      status:
        winners.length > 0
          ? "calculated"
          : "unavailable",

      winners,
    });
  }

  const players =
    [...groups.values()];

  const combined =
    players.map(group =>
      winner(
        group,
        group.rows,
        total(group.rows)
      )
    );

  for (
    const position
    of RECORD_POSITIONS
  ) {
    add(
      `highest-scoring-${position.toLowerCase()}`,

      `Highest-Scoring ${position}`,

      "Most combined starting-lineup points at this position.",

      "points",

      "combined",

      combined.filter(
        row =>
          row.position === position
      )
    );
  }

  add(
    "highest-scoring-player",

    "Highest-Scoring Fantasy Player",

    "Most starting-lineup points across the regular season and championship playoffs.",

    "points",

    "combined",

    combined
  );

  add(
    "best-weekly-performance",

    "Best Individual Weekly Performance",

    "Highest single-week starting-lineup score.",

    "points",

    "combined",

    players.flatMap(group =>
      group.rows.map(row =>
        winner(
          group,
          [row],
          row.points,
          row.week
        )
      )
    )
  );

  add(
    "best-playoff-performer",

    "Best Playoff Performer",

    "Most starting-lineup points during championship playoffs.",

    "points",

    "playoffs",

    players.flatMap(group => {
      const playoffs =
        group.rows.filter(
          row => row.isPlayoffs
        );

      return playoffs.length > 0
        ? [
            winner(
              group,
              playoffs,
              total(playoffs)
            ),
          ]
        : [];
    })
  );

  add(
    "most-consistent-player",

    "Most Consistent Player",

    "Lowest relative scoring variation among players with at least eight regular-season starts and a positive scoring average.",

    "% scoring variation",

    "regular-season",

    players.flatMap(group => {
      const regular =
        group.rows.filter(
          row => !row.isPlayoffs
        );

      if (
        regular.length <
        PLAYER_SUPERLATIVE_POLICY
          .minimumConsistencyStarts
      ) {
        return [];
      }

      const average =
        regular.reduce(
          (sum, row) =>
            sum + row.points,
          0
        ) / regular.length;

      if (average <= 0) {
        return [];
      }

      const variation =
        (
          standardDeviation(regular) /
          average
        ) * 100;

      return [
        winner(
          group,
          regular,
          variation
        ),
      ];
    }),

    "lowest"
  );

  return result(
    true,
    [],
    rows.length
  );
}

export type PlayerSeasonSuperlatives =
  ReturnType<
    typeof calculatePlayerSeasonSuperlatives
  >;