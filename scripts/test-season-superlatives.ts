import assert from "node:assert/strict";

import {
  calculateManagerSeasonSuperlatives,
} from "../lib/manager-season-superlatives";

import {
  calculatePlayerSeasonSuperlatives,
} from "../lib/player-season-superlatives";

import {
  findManagerById,
} from "../lib/league-managers";

import type {
  SeasonAwardsInput,
} from "../lib/season-awards";

import type {
  HistoricalGame,
} from "../lib/lifetime-records";

import type {
  PlayerWeekPerformance,
  RecordPosition,
} from "../lib/player-record-types";

import {
  readFileSync,
} from "node:fs";

let passed = 0;

function check(
  condition: boolean,
  description: string
) {
  assert.ok(condition, description);

  passed++;

  console.log(`PASS: ${description}`);
}

function getManagerIds() {
  const source =
    readFileSync(
      "lib/league-managers.ts",
      "utf8"
    );

  const matches = [
    ...source.matchAll(
      /\bid\s*:\s*["']([^"']+)["']/g
    ),
  ];

  const ids = [
    ...new Set(
      matches.map(match => match[1])
    ),
  ].filter(
    id => Boolean(findManagerById(id))
  );

  assert.ok(
    ids.length >= 10,
    "Ten recognized league managers required."
  );

  return ids.slice(0, 10);
}

const ids = getManagerIds();

function id(number: number) {
  return ids[number - 1];
}

function team(
  number: number,
  points: number
) {
  return {
    managerId: id(number),

    teamName:
      `Fictional Team ${number}`,

    points,
  };
}

function game(
  week: number,
  a: number,
  b: number,
  pointsA: number,
  pointsB: number,
  isPlayoffs = false
): HistoricalGame {
  return {
    season: 2026,

    week,

    isPlayoffs,

    a: team(a, pointsA),

    b: team(b, pointsB),

    winnerManagerId:
      pointsA === pointsB
        ? null
        : pointsA > pointsB
          ? id(a)
          : id(b),
  };
}

function createFixture():
  SeasonAwardsInput {
  const games: HistoricalGame[] = [];

  for (
    let week = 1;
    week <= 14;
    week++
  ) {
    games.push(
      game(week, 1, 10, 150, 80),

      game(week, 2, 9, 140, 90),

      game(week, 3, 8, 130, 100),

      game(week, 4, 7, 120, 105),

      game(week, 5, 6, 115, 110)
    );
  }

  games.push(
    game(15, 1, 8, 155, 100, true),

    game(15, 2, 7, 145, 105, true),

    game(15, 3, 6, 135, 110, true),

    game(15, 4, 5, 125, 115, true),

    game(16, 1, 4, 160, 120, true),

    game(16, 2, 3, 150, 130, true),

    game(17, 1, 2, 170, 140, true)
  );

  return {
    season: 2026,

    games,

    finalSeason: {
      season: 2026,

      finished: true,

      standingsVerified: true,

      standings:
        Array.from(
          { length: 10 },
          (_, index) => ({
            managerId:
              id(index + 1),

            teamName:
              `Fictional Team ${index + 1}`,

            rank: index + 1,
          })
        ),
    },

    historicalCoverageVerified: true,

    regularSeasonEndWeek: 14,

    startWeek: 1,
  };
}

function createPlayerFixture(
  season: SeasonAwardsInput
): PlayerWeekPerformance[] {
  const positions:
    RecordPosition[] = [
      "QB",
      "RB",
      "WR",
      "TE",
      "K",
      "DEF",
    ];

  return season.games.flatMap(game =>
    [game.a, game.b].flatMap(team => {
      const managerNumber =
        ids.indexOf(
          team.managerId
        ) + 1;

      const allocations = [
        team.points - 50,
        10,
        10,
        10,
        10,
        10,
      ];

      return positions.map(
        (position, index) => ({
          season: game.season,

          week: game.week,

          playerId:
            `fictional-${managerNumber}-${position}`,

          playerName:
            `Fictional ${position} ${managerNumber}`,

          position,

          nflTeam: "TST",

          managerId: team.managerId,

          fantasyTeamName:
            team.teamName,

          lineupSlot: position,

          points: allocations[index],

          started: true,

          isPlayoffs:
            game.isPlayoffs,

          isConsolation: false,

          scoringFinal: true,
        })
      );
    })
  );
}

function main() {
  const fixture =
    createFixture();

  const managers =
    calculateManagerSeasonSuperlatives(
      fixture
    );

  check(
    managers.verified,
    "Verified season accepted"
  );

  check(
    managers.totalSuperlatives === 12,
    "Twelve manager superlatives available"
  );

  function managerAward(
    awardId: string
  ) {
    const award =
      managers.superlatives.find(
        row => row.id === awardId
      );

    assert.ok(award);

    return award;
  }

  check(
    managerAward(
      "best-regular-season-record"
    ).winners.length === 5,
    "Tied undefeated managers share best record"
  );

  check(
    managerAward(
      "best-regular-season-record"
    ).winners.every(
      row => row.value === 100
    ),
    "Winning percentage calculated correctly"
  );

  check(
    managerAward(
      "best-scoring-average"
    ).winners[0].managerId === id(1),
    "Best scoring manager identified"
  );

  check(
    managerAward(
      "best-scoring-average"
    ).winners[0].value === 150,
    "Regular-season scoring average correct"
  );

  check(
    managerAward(
      "longest-winning-streak"
    ).winners.every(
      row => row.value === 14
    ),
    "Winning streak correct"
  );

  check(
    managerAward(
      "longest-losing-streak"
    ).winners.every(
      row => row.value === 14
    ),
    "Losing streak correct"
  );

  check(
    managerAward(
      "toughest-schedule"
    ).winners[0].managerId === id(10),
    "Toughest schedule identified"
  );

  check(
    managerAward(
      "toughest-schedule"
    ).winners[0].value === 150,
    "Toughest schedule uses opponent average"
  );

  check(
    managerAward(
      "easiest-schedule"
    ).winners[0].managerId === id(1),
    "Easiest schedule identified"
  );

  check(
    managerAward(
      "easiest-schedule"
    ).winners[0].value === 80,
    "Easiest schedule average correct"
  );

  check(
    managerAward(
      "best-point-differential"
    ).winners[0].value === 980,
    "Best point differential correct"
  );

  check(
    managerAward(
      "worst-point-differential"
    ).winners[0].value === -980,
    "Worst point differential correct"
  );

  check(
    managerAward(
      "most-goat-trophies"
    ).winners[0].value === 14,
    "GOAT totals exclude playoff trophies"
  );

  check(
    managerAward(
      "most-bum-trophies"
    ).winners[0].managerId === id(10),
    "BUM trophy leader identified"
  );

  check(
    managerAward(
      "most-bum-trophies"
    ).winners[0].value === 14,
    "BUM trophy count correct"
  );

  check(
    managerAward(
      "largest-victory"
    ).winners[0].value === 70,
    "Largest winning margin correct"
  );

  check(
    managerAward(
      "closest-victory"
    ).winners[0].value === 5,
    "Closest winning margin correct"
  );

  check(
    managerAward(
      "largest-victory"
    ).winners.length === 14,
    "Shared matchup records retained"
  );

  const performances =
    createPlayerFixture(fixture);

  const playerInput = {
    seasonInput: fixture,

    performances,

    playerCoverageVerified: true,
  };

  const players =
    calculatePlayerSeasonSuperlatives(
      playerInput
    );

  check(
    players.verified,
    "Complete player lineup fixture accepted"
  );

  check(
    players.totalSuperlatives === 10,
    "Ten player superlatives available"
  );

  check(
    players.performancesCounted === 924,
    "All starting-lineup performances counted"
  );

  function playerAward(
    awardId: string
  ) {
    const award =
      players.superlatives.find(
        row => row.id === awardId
      );

    assert.ok(award);

    return award;
  }

  const topQB =
    playerAward(
      "highest-scoring-qb"
    ).winners[0];

  check(
    topQB.playerId ===
      "fictional-1-QB",
    "Highest-scoring quarterback identified"
  );

  check(
    topQB.value === 1735,
    "Quarterback season points correct"
  );

  check(
    topQB.starts === 17,
    "Regular-season and playoff starts included"
  );

  for (
    const position
    of ["rb", "wr", "te", "k", "def"]
  ) {
    check(
      playerAward(
        `highest-scoring-${position}`
      ).winners.length === 2,
      `${position} shared scoring leaders retained`
    );
  }

  check(
    playerAward(
      "highest-scoring-player"
    ).winners[0].playerId ===
      "fictional-1-QB",
    "Overall scoring leader identified"
  );

  check(
    playerAward(
      "best-weekly-performance"
    ).winners[0].value === 120,
    "Best weekly player score correct"
  );

  check(
    playerAward(
      "best-weekly-performance"
    ).winners[0].week === 17,
    "Best performance week retained"
  );

  check(
    playerAward(
      "best-playoff-performer"
    ).winners[0].value === 335,
    "Playoff scoring isolated correctly"
  );

  check(
    playerAward(
      "most-consistent-player"
    ).winners.every(
      row =>
        row.value === 0 &&
        row.starts >= 8
    ),
    "Consistency minimum and variation calculation correct"
  );

  const bench =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      performances: [
        ...performances,

        {
          ...performances[0],

          playerId:
            "fictional-bench-player",

          playerName:
            "Fictional Bench Player",

          lineupSlot: "BN",

          points: 999,

          started: false,
        },
      ],
    });

  check(
    bench.verified &&
    bench.performancesCounted ===
      players.performancesCounted,
    "Bench performances excluded"
  );

  const consolation =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      performances: [
        ...performances,

        {
          ...performances[0],

          playerId:
            "fictional-consolation-player",

          points: 999,

          isConsolation: true,
        },
      ],
    });

  check(
    consolation.verified &&
    consolation.performancesCounted ===
      players.performancesCounted,
    "Consolation performances excluded"
  );

  const traded =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      performances:
        performances.map(row => {
          if (
            row.playerId ===
              "fictional-2-QB" &&
            row.week >= 8
          ) {
            return {
              ...row,

              playerId:
                "fictional-traded-QB",

              playerName:
                "Fictional Traded QB",
            };
          }

          if (
            row.playerId ===
              "fictional-1-QB" &&
            row.week < 8
          ) {
            return {
              ...row,

              playerId:
                "fictional-traded-QB",

              playerName:
                "Fictional Traded QB",
            };
          }

          return row;
        }),
    });

  check(
    traded.verified,
    "Player ownership changes accepted"
  );

  const tradedWinner =
    traded.superlatives.find(
      row =>
        row.id === "highest-scoring-qb"
    )?.winners.find(
      row =>
        row.playerId ===
          "fictional-traded-QB"
    );

  check(
    tradedWinner?.managerIds.length === 2,
    "Traded player contributions combine across managers"
  );

  check(
    tradedWinner?.starts === 17,
    "Traded player starts combine correctly"
  );

  const incomplete =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      playerCoverageVerified: false,
    });

  check(
    !incomplete.verified &&
    incomplete.superlatives.length === 0,
    "Unverified player coverage blocked"
  );

  const missing =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      performances:
        performances.slice(1),
    });

  check(
    !missing.verified,
    "Missing lineup points blocked"
  );

  const duplicate =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      performances: [
        ...performances,
        performances[0],
      ],
    });

  check(
    !duplicate.verified,
    "Duplicate player performance blocked"
  );

  const unfinalized =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      performances:
        performances.map(
          (row, index) =>
            index === 0
              ? {
                  ...row,

                  scoringFinal: false,
                }
              : row
        ),
    });

  check(
    !unfinalized.verified,
    "Unfinalized player scoring blocked"
  );

  const incorrectPhase =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      performances:
        performances.map(
          (row, index) =>
            index === 0
              ? {
                  ...row,

                  isPlayoffs: true,
                }
              : row
        ),
    });

  check(
    !incorrectPhase.verified,
    "Incorrect playoff classification blocked"
  );

  const unknownManager =
    calculatePlayerSeasonSuperlatives({
      ...playerInput,

      performances:
        performances.map(
          (row, index) =>
            index === 0
              ? {
                  ...row,

                  managerId:
                    "unknown-manager",
                }
              : row
        ),
    });

  check(
    !unknownManager.verified,
    "Unidentified manager coverage blocked"
  );

  const unfinishedSeason = {
    ...fixture,

    finalSeason: {
      ...fixture.finalSeason!,

      finished: false,
    },
  };

  check(
    !calculateManagerSeasonSuperlatives(
      unfinishedSeason
    ).verified,
    "Incomplete manager season blocked"
  );

  check(
    !calculatePlayerSeasonSuperlatives({
      ...playerInput,

      seasonInput: unfinishedSeason,
    }).verified,
    "Incomplete player season blocked"
  );

  check(
    !managers.readyForPublication &&
    !players.readyForPublication,
    "Automatic publication disabled"
  );

  check(
    managers.yahooRequests === 0 &&
    players.yahooRequests === 0 &&
    managers.aiRequests === 0 &&
    players.aiRequests === 0 &&
    managers.databaseWrites === 0 &&
    players.databaseWrites === 0,
    "No external operations performed"
  );

  console.log(
    `SUCCESS: ${passed} season superlative tests passed.`
  );
}

main();