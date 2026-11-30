import assert from "node:assert/strict";

import {
  readFileSync,
} from "node:fs";

import {
  prepareSeasonArchive,
  fingerprintSeasonArchive,
  canonicalArchiveJson,
  SEASON_ARCHIVE_POLICY,
} from "../lib/season-archive-preparation";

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

let passed = 0;

function check(
  condition: boolean,
  description: string
) {
  assert.ok(condition, description);

  passed++;

  console.log(`PASS: ${description}`);
}

const source =
  readFileSync(
    "lib/league-managers.ts",
    "utf8"
  );

const ids = [
  ...new Set(
    [...source.matchAll(
      /\bid\s*:\s*["']([^"']+)["']/g
    )].map(match => match[1])
  ),
]
.filter(
  id => Boolean(findManagerById(id))
)
.slice(0, 10);

assert.equal(ids.length, 10);

function id(number: number) {
  return ids[number - 1];
}

function team(
  number: number,
  points: number,
  historicalName?: string
) {
  return {
    managerId: id(number),

    teamName:
      historicalName ??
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

function fixture():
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

function playerFixture(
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
        ids.indexOf(team.managerId) + 1;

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
            `fixture-${managerNumber}-${position}`,

          playerName:
            `Fictional ${position} ${managerNumber}`,

          position,

          nflTeam: "TST",

          managerId: team.managerId,

          fantasyTeamName: team.teamName,

          lineupSlot: position,

          points: allocations[index],

          started: true,

          isPlayoffs: game.isPlayoffs,

          isConsolation: false,

          scoringFinal: true,
        })
      );
    })
  );
}

function main() {
  const seasonInput =
    fixture();

  const performances =
    playerFixture(seasonInput);

  const input = {
    seasonInput,

    performances,

    playerCoverageVerified: true,

    sourceAccessAuthorized: true,

    retentionAuthorized: true,

    authorizationEvidence:
      "Fictional CI authorization only",
  };

  const prepared =
    prepareSeasonArchive(input);

  assert.ok(
    prepared.verified,

    prepared.issues.join("; ")
  );

  const payload =
    prepared.payload;

  assert.ok(payload);

  check(
    prepared.status === "prepared",

    "Completed archive prepared"
  );

  check(
    payload.header.status === "draft",

    "Archive starts in draft status"
  );

  check(
    payload.header.season_year === 2026,

    "Archive season retained"
  );

  check(
    payload.header.participant_count === 10,

    "Ten historical managers preserved"
  );

  check(
    payload.managers.length === 10,

    "Complete manager statistics included"
  );

  check(
    payload.header.total_matchups === 77,

    "Combined matchup count correct"
  );

  check(
    payload.header.regular_season_matchups === 70,

    "Regular-season matchup count correct"
  );

  check(
    payload.header.playoff_matchups === 7,

    "Championship playoff count correct"
  );

  check(
    payload.weeks.length === 17,

    "Complete weekly summaries included"
  );

  check(
    payload.weeklyTrophies.length === 34,

    "Weekly team trophies preserved"
  );

  check(
    payload.awards.length === 14,

    "Fourteen annual awards included"
  );

  check(
    payload.header.summary
      .automaticAwardCount === 7,

    "Seven automatic annual awards included"
  );

  check(
    payload.header.summary
      .pendingReviewCount === 7,

    "Seven pending commissioner reviews retained"
  );

  check(
    payload.superlatives.length === 22,

    "Twenty-two superlatives included"
  );

  check(
    payload.superlatives.filter(
      row => row.category === "manager"
    ).length === 12,

    "Twelve manager superlatives included"
  );

  check(
    payload.superlatives.filter(
      row => row.category === "player"
    ).length === 10,

    "Ten player superlatives included"
  );

  check(
    payload.header.summary
      .playerPerformancesCounted === 924,

    "Player performance coverage preserved"
  );

  const champion =
    payload.managers.find(
      row => row.championship_winner
    );

  assert.ok(champion);

  check(
    champion.manager_key === id(1),

    "Official champion retained"
  );

  check(
    champion.combined_statistics
      .pointsFor === 2585,

    "Champion scoring totals preserved"
  );

  const goat =
    payload.awardRecipients.filter(
      row => row.award_key === "goat-of-year"
    );

  const bum =
    payload.awardRecipients.filter(
      row => row.award_key === "bum-of-year"
    );

  check(
    goat.length === 1 &&
    goat[0].manager_key === id(1) &&
    goat[0].award_value === 14,

    "Annual GOAT uses regular-season trophies"
  );

  check(
    bum.length === 1 &&
    bum[0].manager_key === id(10) &&
    bum[0].award_value === 14,

    "Annual BUM uses regular-season trophies"
  );

  check(
    goat.every(
      row =>
        row.player_name === null &&
        row.award_unit === "trophies"
    ) &&
    bum.every(
      row =>
        row.player_name === null &&
        row.award_unit === "trophies"
    ),

    "GOAT and BUM remain team awards"
  );

  check(
    /^[a-f0-9]{64}$/.test(
      prepared.fingerprint
    ),

    "Valid SHA-256 archive fingerprint"
  );

  check(
    fingerprintSeasonArchive(payload) ===
      prepared.fingerprint,

    "Archive fingerprint reproducible"
  );

  const repeated =
    prepareSeasonArchive(input);

  check(
    repeated.fingerprint ===
      prepared.fingerprint,

    "Identical input generates identical archive"
  );

  check(
    canonicalArchiveJson({
      b: 2,
      a: 1,
    }) ===
    canonicalArchiveJson({
      a: 1,
      b: 2,
    }),

    "Canonical object ordering is stable"
  );

  check(
    fingerprintSeasonArchive({
      score: 100,
    }) !==
    fingerprintSeasonArchive({
      score: 101,
    }),

    "Changed content changes fingerprint"
  );

  const changedAuthorization =
    prepareSeasonArchive({
      ...input,

      authorizationEvidence:
        "Different fictional authorization",
    });

  check(
    changedAuthorization.verified &&
    changedAuthorization.fingerprint !==
      prepared.fingerprint,

    "Changed authorization evidence changes archive identity"
  );

  const renamedSeason = {
    ...seasonInput,

    games:
      seasonInput.games.map(game => {
        if (
          game.week === 1 &&
          game.a.managerId === id(1)
        ) {
          return {
            ...game,

            a: {
              ...game.a,

              teamName:
                "Original Historical Team",
            },
          };
        }

        return game;
      }),
  };

  const renamed =
    prepareSeasonArchive({
      ...input,

      seasonInput: renamedSeason,

      performances:
        playerFixture(renamedSeason),
    });

  check(
    renamed.verified,

    "Historical team rename accepted"
  );

  check(
    Boolean(
      renamed.payload?.weeklyTrophies.some(
        row =>
          row.week === 1 &&
          row.trophy_type === "goat" &&
          row.team_name ===
            "Original Historical Team"
      )
    ),

    "Original weekly team name preserved"
  );

  const tiedSeason = {
    ...seasonInput,

    games:
      seasonInput.games.map(game => {
        if (
          game.week === 1 &&
          game.a.managerId === id(2)
        ) {
          return {
            ...game,

            a: {
              ...game.a,

              points: 150,
            },
          };
        }

        return game;
      }),
  };

  const tied =
    prepareSeasonArchive({
      ...input,

      seasonInput: tiedSeason,

      performances:
        playerFixture(tiedSeason),
    });

  check(
    tied.verified,

    "Shared weekly trophy archive accepted"
  );

  check(
    tied.payload?.weeklyTrophies.filter(
      row =>
        row.week === 1 &&
        row.trophy_type === "goat"
    ).length === 2,

    "Both tied weekly GOAT recipients preserved"
  );

  const unauthorized =
    prepareSeasonArchive({
      ...input,

      sourceAccessAuthorized: false,
    });

  check(
    !unauthorized.verified &&
    unauthorized.payload === null,

    "Unauthorized source blocked"
  );

  const noRetention =
    prepareSeasonArchive({
      ...input,

      retentionAuthorized: false,
    });

  check(
    !noRetention.verified &&
    noRetention.payload === null,

    "Unauthorized retention blocked"
  );

  const noEvidence =
    prepareSeasonArchive({
      ...input,

      authorizationEvidence: " ",
    });

  check(
    !noEvidence.verified,

    "Missing authorization evidence blocked"
  );

  const unverifiedPlayers =
    prepareSeasonArchive({
      ...input,

      playerCoverageVerified: false,
    });

  check(
    !unverifiedPlayers.verified,

    "Unverified player coverage blocked"
  );

  const missingPlayer =
    prepareSeasonArchive({
      ...input,

      performances:
        performances.slice(1),
    });

  check(
    !missingPlayer.verified,

    "Incomplete player lineup blocked"
  );

  const duplicatePlayer =
    prepareSeasonArchive({
      ...input,

      performances: [
        ...performances,

        performances[0],
      ],
    });

  check(
    !duplicatePlayer.verified,

    "Duplicate player data blocked"
  );

  const incomplete =
    prepareSeasonArchive({
      ...input,

      seasonInput: {
        ...seasonInput,

        finalSeason: {
          ...seasonInput.finalSeason!,

          finished: false,
        },
      },
    });

  check(
    !incomplete.verified,

    "Incomplete season blocked"
  );

  const missingGame =
    prepareSeasonArchive({
      ...input,

      seasonInput: {
        ...seasonInput,

        games:
          seasonInput.games.slice(1),
      },
    });

  check(
    !missingGame.verified,

    "Missing official matchup blocked"
  );

  const unverifiedHistory =
    prepareSeasonArchive({
      ...input,

      seasonInput: {
        ...seasonInput,

        historicalCoverageVerified: false,
      },
    });

  check(
    !unverifiedHistory.verified,

    "Unverified historical coverage blocked"
  );

  assert.throws(
    () =>
      fingerprintSeasonArchive({
        score: Number.NaN,
      })
  );

  passed++;

  console.log(
    "PASS: Non-finite archive values rejected"
  );

  check(
    !prepared.readyForPublication &&
    !prepared.productionWritesEnabled &&
    !prepared.automaticPublicationEnabled,

    "Production storage and publication disabled"
  );

  check(
    prepared.databaseWrites === 0 &&
    prepared.yahooRequests === 0 &&
    prepared.aiRequests === 0 &&
    prepared.emailsSent === 0,

    "No external operations performed"
  );

  check(
    !SEASON_ARCHIVE_POLICY
      .productionWritesEnabled,

    "Archive policy remains locked"
  );

  console.log(
    `SUCCESS: ${passed} archive preparation tests passed.`
  );
}

main();