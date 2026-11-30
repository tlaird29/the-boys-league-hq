import assert from "node:assert/strict";

import {
  readFileSync,
} from "node:fs";

import {
  execFileSync,
} from "node:child_process";

import {
  prepareSeasonArchive,
  fingerprintSeasonArchive,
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

// --------------------------------------------------
// Isolated database protection
// --------------------------------------------------

assert.equal(
  process.env.SEASON_ARCHIVE_INTEGRATION_TEST,
  "true",
  "Integration test must be explicitly enabled."
);

assert.equal(
  process.env.PGDATABASE,
  "archive_integration_ci",
  "Only the isolated integration database is permitted."
);

assert.equal(
  process.env.PGHOST,
  "localhost",
  "Remote database connections are prohibited."
);

assert.equal(
  process.env.PGPORT,
  "5432"
);

assert.equal(
  process.env.PGUSER,
  "postgres"
);

assert.equal(
  process.env.GITHUB_ACTIONS,
  "true",
  "This test is restricted to GitHub Actions."
);

function sql(statement: string): string {
  return execFileSync(
    "psql",
    [
      "-X",
      "-q",
      "-A",
      "-t",
      "-v",
      "ON_ERROR_STOP=1",
      "-h",
      "localhost",
      "-p",
      "5432",
      "-U",
      "postgres",
      "-d",
      "archive_integration_ci",
    ],
    {
      input: statement,

      encoding: "utf8",

      maxBuffer: 20 * 1024 * 1024,
    }
  ).trim();
}

function queryJson(statement: string): any {
  return JSON.parse(sql(statement));
}

function literal(value: string): string {
  return "'" + value.replace(/'/g, "''") + "'";
}

const TABLES = [
  "season_archives",
  "season_archive_managers",
  "season_archive_weeks",
  "season_archive_weekly_trophies",
  "season_archive_awards",
  "season_archive_award_recipients",
  "season_archive_superlatives",
  "season_archive_events",
] as const;

function tableCount(table: typeof TABLES[number]) {
  return Number(
    sql(`select count(*) from public.${table};`)
  );
}

function snapshotCounts() {
  return Object.fromEntries(
    TABLES.map(table => [
      table,
      tableCount(table),
    ])
  );
}

function readArchive(season = 2026) {
  return queryJson(`
    select public.season_archive_read(${season});
  `);
}

function listArchives() {
  return queryJson(`
    select public.season_archive_list();
  `);
}

function writeArchive(
  payload: unknown,
  fingerprint: string
) {
  return queryJson(`
    select public.season_archive_write(
      ${literal(JSON.stringify(payload))}::jsonb,
      ${literal(fingerprint)}
    );
  `);
}

function assertRejected(
  callback: () => unknown,
  description: string
) {
  let rejected = false;

  try {
    callback();
  } catch {
    rejected = true;
  }

  check(rejected, description);
}

// --------------------------------------------------
// Fictional season fixture
// --------------------------------------------------

const source = readFileSync(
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

function seasonFixture(): SeasonAwardsInput {
  const games: HistoricalGame[] = [];

  for (let week = 1; week <= 14; week++) {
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

      standings: Array.from(
        { length: 10 },
        (_, index) => ({
          managerId: id(index + 1),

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
  const positions: RecordPosition[] = [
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

function prepare(seasonInput: SeasonAwardsInput) {
  const result = prepareSeasonArchive({
    seasonInput,

    performances:
      playerFixture(seasonInput),

    playerCoverageVerified: true,

    sourceAccessAuthorized: true,

    retentionAuthorized: true,

    authorizationEvidence:
      "PRIVATE_INTEGRATION_AUTHORIZATION",
  });

  assert.ok(
    result.verified,
    result.issues.join("; ")
  );

  assert.ok(result.payload);

  assert.ok(result.fingerprint);

  assert.equal(
    fingerprintSeasonArchive(result.payload),
    result.fingerprint
  );

  return {
    payload: result.payload,

    fingerprint: result.fingerprint,
  };
}

// --------------------------------------------------
// Simulated commissioner publication
// Isolated CI only. Not a production workflow.
// --------------------------------------------------

function simulatePublication(
  archiveId: string,
  previousArchiveId?: string
) {
  const archive = literal(archiveId);

  const supersede = previousArchiveId
    ? `
      update public.season_archives
      set
        status = 'superseded',
        superseded_at = now()
      where id = ${literal(previousArchiveId)}::uuid;
    `
    : "";

  sql(`
    begin;

    insert into public.season_archive_award_recipients (
      archive_id,
      award_key,
      recipient_key,
      manager_key,
      team_name,
      player_name,
      award_value,
      award_unit,
      week,
      evidence
    )
    select
      a.archive_id,
      a.award_key,
      'integration-review-' || a.award_key,
      m.manager_key,
      m.team_name,

      case
        when a.award_key in (
          'league-mvp',
          'draft-steal',
          'draft-disaster'
        )
        then 'Fictional Reviewed Player'
        else null
      end,

      null,
      null,
      null,
      'PRIVATE_INTEGRATION_REVIEW_EVIDENCE'

    from public.season_archive_awards a

    join public.season_archive_managers m
      on m.archive_id = a.archive_id
      and m.final_rank = 1

    where a.archive_id = ${archive}::uuid
      and a.selection_method = 'review'
      and a.status = 'awaiting-review';

    update public.season_archive_awards
    set status = 'approved'
    where archive_id = ${archive}::uuid
      and selection_method = 'review';

    update public.season_archives
    set
      status = 'verified',
      verified_at = now()
    where id = ${archive}::uuid;

    ${supersede}

    update public.season_archives
    set
      status = 'published',
      commissioner_approved = true,
      published_at = now()
    where id = ${archive}::uuid;

    commit;
  `);
}

function sortedRows(
  rows: any[],
  key: (row: any) => string
) {
  return [...rows].sort(
    (a, b) => key(a).localeCompare(key(b))
  );
}

// --------------------------------------------------
// Integration tests
// --------------------------------------------------

function main() {
  check(
    sql("select current_database();") ===
      "archive_integration_ci",

    "Connected to isolated CI database"
  );

  check(
    TABLES.every(
      table => tableCount(table) === 0
    ),

    "Database starts empty"
  );

  check(
    listArchives().length === 0,

    "Published archive directory starts empty"
  );

  check(
    readArchive().status === "unavailable",

    "Unpublished season returns unavailable"
  );

  check(
    !SEASON_ARCHIVE_POLICY.productionWritesEnabled &&
    !SEASON_ARCHIVE_POLICY.automaticPublicationEnabled,

    "Production archive policies remain disabled"
  );

  const season = seasonFixture();

  const first = prepare(season);

  check(
    first.payload.managers.length === 10 &&
    first.payload.weeks.length === 17 &&
    first.payload.weeklyTrophies.length === 34 &&
    first.payload.awards.length === 14 &&
    first.payload.superlatives.length === 22,

    "Real preparation engine generated complete archive"
  );

  const repeated = prepare(season);

  check(
    repeated.fingerprint === first.fingerprint,

    "Prepared archive fingerprint is reproducible"
  );

  // Store the actual TypeScript-generated payload.

  const created = writeArchive(
    first.payload,
    first.fingerprint
  );

  assert.equal(created.status, "created");

  assert.equal(created.revision, 1);

  assert.equal(created.published, false);

  assert.ok(created.archiveId);

  passed++;

  console.log(
    "PASS: Prepared archive stored by atomic writer"
  );

  check(
    tableCount("season_archives") === 1 &&
    tableCount("season_archive_managers") === 10 &&
    tableCount("season_archive_weeks") === 17 &&
    tableCount("season_archive_weekly_trophies") === 34 &&
    tableCount("season_archive_awards") === 14 &&
    tableCount("season_archive_superlatives") === 22,

    "Stored archive row counts reconcile"
  );

  const beforeDuplicate = snapshotCounts();

  const duplicate = writeArchive(
    first.payload,
    first.fingerprint
  );

  check(
    duplicate.status === "existing" &&
    duplicate.archiveId === created.archiveId &&
    duplicate.revision === 1,

    "Duplicate archive returns existing revision"
  );

  assert.deepEqual(
    snapshotCounts(),
    beforeDuplicate
  );

  passed++;

  console.log(
    "PASS: Duplicate write created no additional records"
  );

  check(
    readArchive().status === "unavailable" &&
    listArchives().length === 0,

    "Stored draft remains hidden"
  );

  // Invalid payload must leave all tables unchanged.

  const invalid = structuredClone(first.payload);

  invalid.weeklyTrophies.pop();

  const beforeInvalid = snapshotCounts();

  assertRejected(
    () => writeArchive(
      invalid,
      fingerprintSeasonArchive(invalid)
    ),

    "Incomplete weekly trophy payload rejected"
  );

  assert.deepEqual(
    snapshotCounts(),
    beforeInvalid
  );

  passed++;

  console.log(
    "PASS: Invalid archive transaction rolled back"
  );

  // Simulate verified but unpublished state.

  sql(`
    update public.season_archives
    set
      status = 'verified',
      verified_at = now()
    where id = ${literal(created.archiveId)}::uuid;
  `);

  check(
    readArchive().status === "unavailable" &&
    listArchives().length === 0,

    "Verified but unpublished archive remains hidden"
  );

  // Simulate commissioner approval in CI.

  simulatePublication(created.archiveId);

  const published = readArchive();

  check(
    published.status === "available" &&
    published.databaseWrites === 0 &&
    published.archive.revision === 1,

    "Published archive retrieved successfully"
  );

  const archive = published.archive;

  check(
    archive.season === 2026 &&
    archive.participantCount === 10 &&
    archive.totalMatchups === 77 &&
    archive.regularSeasonMatchups === 70 &&
    archive.playoffMatchups === 7,

    "Published season totals reconcile"
  );

  // Compare every manager statistics object.

  for (const manager of first.payload.managers) {
    const retrieved = archive.managers.find(
      (row: any) =>
        row.managerId === manager.manager_key
    );

    assert.ok(retrieved);

    assert.equal(
      retrieved.managerName,
      manager.manager_name
    );

    assert.equal(
      retrieved.teamName,
      manager.team_name
    );

    assert.equal(
      retrieved.finalRank,
      manager.final_rank
    );

    assert.equal(
      retrieved.championshipWinner,
      manager.championship_winner
    );

    assert.equal(
      retrieved.playoffParticipant,
      manager.playoff_participant
    );

    assert.deepEqual(
      retrieved.regularSeason,
      manager.regular_season_statistics
    );

    assert.deepEqual(
      retrieved.playoffs,
      manager.playoff_statistics
    );

    assert.deepEqual(
      retrieved.combined,
      manager.combined_statistics
    );

    assert.equal(
      retrieved.regularSeasonGoatTrophies,
      manager.regular_season_goat_trophies
    );

    assert.equal(
      retrieved.regularSeasonBumTrophies,
      manager.regular_season_bum_trophies
    );

    assert.equal(
      retrieved.playoffGoatTrophies,
      manager.playoff_goat_trophies
    );

    assert.equal(
      retrieved.playoffBumTrophies,
      manager.playoff_bum_trophies
    );
  }

  passed++;

  console.log(
    "PASS: Every manager statistics object survived storage and retrieval"
  );

  const champion = archive.managers.find(
    (row: any) => row.championshipWinner
  );

  check(
    champion.managerId === id(1) &&
    champion.combined.pointsFor === 2585 &&
    champion.regularSeasonGoatTrophies === 14 &&
    champion.playoffGoatTrophies === 3,

    "Champion statistics preserved"
  );

  // Compare all weekly summaries.

  assert.deepEqual(
    archive.weeks,

    first.payload.weeks.map(row => ({
      week: row.week,

      isPlayoffs: row.is_playoffs,

      teamCount: row.team_count,

      highestScore: row.highest_score,

      lowestScore: row.lowest_score,
    }))
  );

  passed++;

  console.log(
    "PASS: All weekly summaries preserved"
  );

  // Compare every weekly trophy.

  const trophyKey = (row: any) =>
    `${row.week}:${row.trophyType}:${row.managerId}`;

  const expectedTrophies =
    first.payload.weeklyTrophies.map(row => ({
      week: row.week,

      trophyType: row.trophy_type,

      managerId: row.manager_key,

      teamName: row.team_name,

      score: row.score,

      isPlayoffs: row.week > 14,
    }));

  const actualTrophies =
    archive.weeklyTrophies.map((row: any) => ({
      week: row.week,

      trophyType: row.trophyType,

      managerId: row.managerId,

      teamName: row.teamName,

      score: row.score,

      isPlayoffs: row.isPlayoffs,
    }));

  assert.deepEqual(
    sortedRows(actualTrophies, trophyKey),

    sortedRows(expectedTrophies, trophyKey)
  );

  passed++;

  console.log(
    "PASS: All weekly GOAT and BUM team trophies preserved"
  );

  // Annual trophy winners.

  const goat = archive.awardRecipients.filter(
    (row: any) =>
      row.awardId === "goat-of-year"
  );

  const bum = archive.awardRecipients.filter(
    (row: any) =>
      row.awardId === "bum-of-year"
  );

  check(
    goat.length === 1 &&
    goat[0].managerId === id(1) &&
    goat[0].value === 14 &&
    goat[0].unit === "trophies" &&
    goat[0].playerName === null,

    "Annual GOAT uses regular-season team trophy count"
  );

  check(
    bum.length === 1 &&
    bum[0].managerId === id(10) &&
    bum[0].value === 14 &&
    bum[0].unit === "trophies" &&
    bum[0].playerName === null,

    "Annual BUM uses regular-season team trophy count"
  );

  check(
    archive.awards.length === 14 &&
    archive.awards.filter(
      (row: any) => row.method === "automatic"
    ).length === 7 &&
    archive.awards.filter(
      (row: any) => row.status === "approved"
    ).length === 7,

    "All annual award statuses preserved"
  );

  for (const award of first.payload.awardRecipients) {
    const matches = archive.awardRecipients.filter(
      (row: any) =>
        row.awardId === award.award_key &&
        row.managerId === award.manager_key &&
        row.playerName === award.player_name &&
        row.teamName === award.team_name &&
        row.value === award.award_value &&
        row.unit === award.award_unit &&
        row.week === award.week
    );

    assert.equal(matches.length, 1);
  }

  passed++;

  console.log(
    "PASS: All calculated annual award recipients preserved"
  );

  // Compare every statistical superlative.

  const expectedSuperlatives =
    first.payload.superlatives.map(row => ({
      category: row.category,

      id: row.superlative_key,

      name: row.superlative_name,

      description: row.description,

      unit: row.unit,

      scope: row.scope,

      status: row.status,

      winners: row.winners,
    }));

  const superlativeKey = (row: any) =>
    `${row.category}:${row.id}`;

  assert.deepEqual(
    sortedRows(
      archive.superlatives,
      superlativeKey
    ),

    sortedRows(
      expectedSuperlatives,
      superlativeKey
    )
  );

  passed++;

  console.log(
    "PASS: All manager and player superlatives preserved"
  );

  // Privacy protection.

  const publicJson = JSON.stringify(published);

  check(
    !publicJson.includes(
      "PRIVATE_INTEGRATION_AUTHORIZATION"
    ) &&
    !publicJson.includes(
      "PRIVATE_INTEGRATION_REVIEW_EVIDENCE"
    ) &&
    !publicJson.includes(first.fingerprint),

    "Private authorization and review evidence excluded"
  );

  check(
    archive.awardRecipients.every(
      (row: any) => !("evidence" in row)
    ) &&
    archive.awards.every(
      (row: any) => !("explanation" in row)
    ),

    "Internal award evidence fields excluded"
  );

  const directory = listArchives();

  check(
    directory.length === 1 &&
    directory[0].season === 2026 &&
    directory[0].revision === 1 &&
    directory[0].championManagerId === id(1),

    "Published archive directory reconciles"
  );

  // New revision with shared trophies and historical names.

  const changedSeason: SeasonAwardsInput = {
    ...season,

    games: season.games.map(row => {
      if (
        row.week === 1 &&
        row.a.managerId === id(1)
      ) {
        return {
          ...row,

          a: {
            ...row.a,

            teamName:
              "Fictional Historical Team Name",
          },
        };
      }

      if (
        row.week === 1 &&
        row.a.managerId === id(2)
      ) {
        return {
          ...row,

          a: {
            ...row.a,

            points: 150,
          },
        };
      }

      return row;
    }),
  };

  const second = prepare(changedSeason);

  check(
    second.fingerprint !== first.fingerprint,

    "Changed season evidence creates new fingerprint"
  );

  check(
    second.payload.weeklyTrophies.filter(
      row =>
        row.week === 1 &&
        row.trophy_type === "goat"
    ).length === 2,

    "Preparation engine preserves shared weekly GOAT"
  );

  const revised = writeArchive(
    second.payload,
    second.fingerprint
  );

  check(
    revised.status === "created" &&
    revised.revision === 2 &&
    revised.archiveId !== created.archiveId,

    "Changed archive creates revision two"
  );

  check(
    readArchive().archive.revision === 1 &&
    listArchives()[0].revision === 1,

    "New draft does not replace existing publication"
  );

  // Simulate approved replacement publication.

  simulatePublication(
    revised.archiveId,
    created.archiveId
  );

  const latest = readArchive();

  check(
    latest.status === "available" &&
    latest.archive.revision === 2,

    "Latest approved revision replaces previous publication"
  );

  const sharedGoats =
    latest.archive.weeklyTrophies.filter(
      (row: any) =>
        row.week === 1 &&
        row.trophyType === "goat"
    );

  check(
    sharedGoats.length === 2 &&
    sharedGoats.every(
      (row: any) => row.score === 150
    ),

    "Shared weekly trophy winners survive full pipeline"
  );

  check(
    sharedGoats.some(
      (row: any) =>
        row.managerId === id(1) &&
        row.teamName ===
          "Fictional Historical Team Name"
    ),

    "Historical team name survives full pipeline"
  );

  check(
    sharedGoats.some(
      (row: any) => row.managerId === id(2)
    ),

    "Second shared trophy recipient preserved"
  );

  const revisedBum =
    latest.archive.awardRecipients.find(
      (row: any) =>
        row.awardId === "bum-of-year"
    );

  check(
    revisedBum.managerId === id(10) &&
    revisedBum.value === 14 &&
    revisedBum.playerName === null,

    "Annual BUM remains unchanged after revised publication"
  );

  check(
    listArchives().length === 1 &&
    listArchives()[0].revision === 2,

    "Archive directory exposes only active published revision"
  );

  check(
    sql(`
      select status
      from public.season_archives
      where id = ${literal(created.archiveId)}::uuid;
    `) === "superseded",

    "Previous revision retained as superseded"
  );

  // Read-only verification.

  const beforeReads = snapshotCounts();

  readArchive();

  listArchives();

  readArchive(2025);

  assert.deepEqual(
    snapshotCounts(),
    beforeReads
  );

  passed++;

  console.log(
    "PASS: Archive reads created no additional records"
  );

  check(
    readArchive(2025).status === "unavailable",

    "Missing historical season remains unavailable"
  );

  // Verify application execution remains locked.

  for (const role of [
    "anon",
    "authenticated",
    "service_role",
  ]) {
    for (const signature of [
      "public.season_archive_write(jsonb,text)",
      "public.season_archive_read(integer)",
      "public.season_archive_list()",
    ]) {
      assert.equal(
        sql(`
          select has_function_privilege(
            ${literal(role)},
            ${literal(signature)},
            'EXECUTE'
          );
        `),

        "f"
      );
    }
  }

  passed++;

  console.log(
    "PASS: All application writer and reader execution privileges remain disabled"
  );

  check(
    tableCount("season_archives") === 2,

    "Exactly two archive revisions retained"
  );

  console.log("");

  console.log(
    `SUCCESS: ${passed} end-to-end archive integration tests passed.`
  );
}

// --------------------------------------------------
// Execute and clean isolated database
// --------------------------------------------------

try {
  main();
} finally {
  sql(`
    truncate table
      public.season_archive_events,
      public.season_archive_award_recipients,
      public.season_archive_awards,
      public.season_archive_weekly_trophies,
      public.season_archive_weeks,
      public.season_archive_superlatives,
      public.season_archive_managers,
      public.season_archives
    restart identity;
  `);

  assert.ok(
    TABLES.every(
      table => tableCount(table) === 0
    )
  );

  console.log(
    "PASS: All isolated integration test records removed"
  );
}