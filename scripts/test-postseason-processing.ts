import assert from "node:assert/strict";

import {
  readFileSync,
} from "node:fs";

import {
  NextRequest,
} from "next/server";

import {
  POSTSEASON_POLICY,
  getPostseasonCalendar,
  getScheduledPostseasonStatus,
  planPostseasonProcessing,
  type PostseasonEvidence,
  type PostseasonInput,
} from "../lib/postseason-processing";

import {
  fingerprintSeasonArchive,
  type SeasonArchivePreparationInput,
} from "../lib/season-archive-preparation";

import {
  findManagerById,
} from "../lib/league-managers";

import {
  getSeasonRecaps,
} from "../app/season-recaps";

import type {
  HistoricalGame,
} from "../lib/lifetime-records";

import type {
  SeasonAwardsInput,
} from "../lib/season-awards";

import type {
  PlayerWeekPerformance,
  RecordPosition,
} from "../lib/player-record-types";

import {
  GET as postseasonCron,
} from "../app/api/cron/season-finale/route";

let passed = 0;

function check(
  condition: boolean,
  description: string
) {
  assert.ok(
    condition,
    description
  );

  passed++;

  console.log(
    `PASS: ${description}`
  );
}

function date(value: string) {
  return new Date(value);
}

const managerSource =
  readFileSync(
    "lib/league-managers.ts",
    "utf8"
  );

const managerIds = [
  ...new Set(
    [
      ...managerSource.matchAll(
        /\bid\s*:\s*["']([^"']+)["']/g
      ),
    ].map(match => match[1])
  ),
]
.filter(
  id => Boolean(
    findManagerById(id)
  )
)
.slice(0, 10);

assert.equal(
  managerIds.length,
  10
);

function managerId(
  number: number
) {
  return managerIds[number - 1];
}

function team(
  number: number,
  points: number
) {
  return {
    managerId:
      managerId(number),

    teamName:
      `Fictional Team ${number}`,

    points,
  };
}

function game(
  season: number,
  week: number,
  a: number,
  b: number,
  pointsA: number,
  pointsB: number,
  isPlayoffs = false
): HistoricalGame {
  return {
    season,

    week,

    isPlayoffs,

    a: team(a, pointsA),

    b: team(b, pointsB),

    winnerManagerId:
      pointsA === pointsB
        ? null
        : pointsA > pointsB
          ? managerId(a)
          : managerId(b),
  };
}

function seasonFixture(
  season = 2026
): SeasonAwardsInput {
  const games:
    HistoricalGame[] = [];

  const regularEnd =
    season === 2020
      ? 13
      : 14;

  for (
    let week = 1;
    week <= regularEnd;
    week++
  ) {
    games.push(
      game(
        season, week,
        1, 10, 150, 80
      ),

      game(
        season, week,
        2, 9, 140, 90
      ),

      game(
        season, week,
        3, 8, 130, 100
      ),

      game(
        season, week,
        4, 7, 120, 105
      ),

      game(
        season, week,
        5, 6, 115, 110
      )
    );
  }

  games.push(
    game(
      season, regularEnd + 1,
      1, 8, 155, 100, true
    ),

    game(
      season, regularEnd + 1,
      2, 7, 145, 105, true
    ),

    game(
      season, regularEnd + 1,
      3, 6, 135, 110, true
    ),

    game(
      season, regularEnd + 1,
      4, 5, 125, 115, true
    ),

    game(
      season, regularEnd + 2,
      1, 4, 160, 120, true
    ),

    game(
      season, regularEnd + 2,
      2, 3, 150, 130, true
    ),

    game(
      season, regularEnd + 3,
      1, 2, 170, 140, true
    )
  );

  return {
    season,

    games,

    finalSeason: {
      season,

      finished: true,

      standingsVerified: true,

      standings: Array.from(
        { length: 10 },
        (_, index) => ({
          managerId:
            managerId(index + 1),

          teamName:
            `Fictional Team ${index + 1}`,

          rank: index + 1,
        })
      ),
    },

    historicalCoverageVerified:
      true,

    regularSeasonEndWeek:
      regularEnd,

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

  return season.games.flatMap(
    matchup =>
      [
        matchup.a,
        matchup.b,
      ].flatMap(team => {
        const number =
          managerIds.indexOf(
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
            season:
              matchup.season,

            week:
              matchup.week,

            playerId:
              `fixture-${number}-${position}`,

            playerName:
              `Fictional ${position} ${number}`,

            position,

            nflTeam: "TST",

            managerId:
              team.managerId,

            fantasyTeamName:
              team.teamName,

            lineupSlot:
              position,

            points:
              allocations[index],

            started: true,

            isPlayoffs:
              matchup.isPlayoffs,

            isConsolation:
              false,

            scoringFinal:
              true,
          })
        );
      })
  );
}

function archiveFixture(
  season = 2026
): SeasonArchivePreparationInput {
  const seasonInput =
    seasonFixture(season);

  return {
    seasonInput,

    performances:
      playerFixture(
        seasonInput
      ),

    playerCoverageVerified:
      true,

    sourceAccessAuthorized:
      true,

    retentionAuthorized:
      true,

    authorizationEvidence:
      "FICTIONAL_POSTSEASON_TEST_AUTHORIZATION",
  };
}

const evidence:
  PostseasonEvidence = {
    season: 2026,

    championshipWeek: 17,

    championshipEndDate:
      "2027-01-04",

    leagueFinished: true,

    allMatchupsFinalized: true,

    standingsVerified: true,

    historicalCoverageVerified:
      true,

    playerCoverageVerified:
      true,

    sourceAccessAuthorized:
      true,

    retentionAuthorized:
      true,
  };

const input:
  PostseasonInput = {
    season: 2026,

    now:
      date(
        "2027-01-10T18:00:00Z"
      ),

    evidence,

    archiveInput:
      archiveFixture(),

    existingArchives: [],
  };

function withEvidence(
  changes:
    Partial<PostseasonEvidence>
) {
  return planPostseasonProcessing({
    ...input,

    evidence: {
      ...evidence,
      ...changes,
    },
  });
}

function assertNoExternalActions(
  result: {
    yahooRequests: number;
    aiRequests: number;
    databaseWrites: number;
    emailsSent: number;
    documentariesGenerated: number;
  }
) {
  assert.equal(
    result.yahooRequests,
    0
  );

  assert.equal(
    result.aiRequests,
    0
  );

  assert.equal(
    result.databaseWrites,
    0
  );

  assert.equal(
    result.emailsSent,
    0
  );

  assert.equal(
    result.documentariesGenerated,
    0
  );
}

async function main() {
  // ----------------------------------
  // Calendar and annual rollover
  // ----------------------------------

  check(
    getPostseasonCalendar(
      date("2026-12-31T23:00:00Z")
    ).activeSeason === 2026,

    "December remains in the current fantasy season"
  );

  check(
    getPostseasonCalendar(
      date("2027-01-10T18:00:00Z")
    ).activeSeason === 2026,

    "January championship retains the previous calendar year"
  );

  check(
    getPostseasonCalendar(
      date("2027-09-01T05:59:59Z")
    ).activeSeason === 2026,

    "Season does not roll over before Boise midnight"
  );

  check(
    getPostseasonCalendar(
      date("2027-09-01T06:00:00Z")
    ).activeSeason === 2027,

    "September rollover follows Boise local time"
  );

  const rollover =
    getPostseasonCalendar(
      date("2027-09-01T06:00:00Z")
    );

  assert.deepEqual(
    rollover.archiveYears,
    [
      2027,
      2026,
      2025,
      2024,
      2023,
      2022,
      2021,
      2020,
    ]
  );

  check(
    rollover.previousSeason === 2026 &&
    rollover.nextSeason === 2028,

    "Rollover preserves historical and future season identities"
  );

  assert.deepEqual(
    getSeasonRecaps(
      date("2027-09-01T06:00:00Z")
    ).map(recap => recap.year),

    rollover.archiveYears
  );

  check(
    true,

    "Website archive directory agrees with postseason calendar"
  );

  check(
    getPostseasonCalendar(
      date("2020-09-01T06:00:00Z")
    ).previousSeason === null,

    "Inaugural season has no fabricated previous season"
  );

  // ----------------------------------
  // Invalid inputs
  // ----------------------------------

  check(
    planPostseasonProcessing({
      ...input,
      now: new Date("invalid"),
    }).status === "blocked",

    "Invalid processing date is rejected"
  );

  check(
    planPostseasonProcessing({
      ...input,
      season: 2019,
    }).status === "blocked",

    "Pre-league season is rejected"
  );

  check(
    planPostseasonProcessing({
      ...input,
      season: 2028,
    }).status === "blocked",

    "Future season is rejected"
  );

  check(
    withEvidence({
      season: 2025,
    }).status === "blocked",

    "Mismatched evidence season is rejected"
  );

  check(
    withEvidence({
      championshipWeek: 19,
    }).status === "blocked",

    "Invalid championship week is rejected"
  );

  check(
    withEvidence({
      championshipEndDate:
        "2027-02-30",
    }).status === "blocked",

    "Impossible championship date is rejected"
  );

  check(
    withEvidence({
      championshipEndDate:
        "2028-01-04",
    }).status === "blocked",

    "Wrong championship year is rejected"
  );

  // ----------------------------------
  // Authorization and completion
  // ----------------------------------

  check(
    planPostseasonProcessing({
      ...input,
      evidence: null,
    }).status === "waiting",

    "Missing championship evidence prevents processing"
  );

  check(
    withEvidence({
      sourceAccessAuthorized: false,
    }).status === "blocked",

    "Unauthorized source access prevents processing"
  );

  check(
    withEvidence({
      retentionAuthorized: false,
    }).status === "blocked",

    "Unauthorized historical retention prevents processing"
  );

  check(
    planPostseasonProcessing({
      ...input,

      now:
        date(
          "2027-01-06T23:59:59Z"
        ),
    }).status === "waiting",

    "Processing waits for championship safety delay"
  );

  check(
    withEvidence({
      leagueFinished: false,
    }).status === "waiting",

    "Unfinished league prevents processing"
  );

  check(
    withEvidence({
      allMatchupsFinalized: false,
    }).status === "waiting",

    "Unfinalized matchups prevent processing"
  );

  check(
    withEvidence({
      standingsVerified: false,
    }).status === "waiting",

    "Unverified standings prevent processing"
  );

  check(
    withEvidence({
      historicalCoverageVerified:
        false,
    }).status === "waiting",

    "Incomplete matchup coverage prevents processing"
  );

  check(
    withEvidence({
      playerCoverageVerified:
        false,
    }).status === "waiting",

    "Incomplete lineup coverage prevents processing"
  );

  check(
    planPostseasonProcessing({
      ...input,
      archiveInput: null,
    }).status === "waiting",

    "Missing archive data prevents processing"
  );

  check(
    withEvidence({
      championshipWeek: 18,
    }).status === "blocked",

    "Archive and championship calendars must agree"
  );

  // ----------------------------------
  // Real archive preparation
  // ----------------------------------

  const prepared =
    planPostseasonProcessing(
      input
    );

  assert.equal(
    prepared.status,
    "prepared-for-review",

    prepared.issues.join("; ")
  );

  assert.ok(
    prepared.archive
  );

  assert.ok(
    prepared.fingerprint
  );

  assert.ok(
    prepared.reviewPlan
  );

  const archive =
    prepared.archive;

  const fingerprint =
    prepared.fingerprint;

  check(
    archive.managers.length === 10,

    "All ten fictional managers are preserved"
  );

  check(
    archive.weeks.length === 17,

    "All regular-season and playoff weeks are preserved"
  );

  check(
    archive.awards.length === 14,

    "All fourteen annual awards are prepared"
  );

  check(
    archive.superlatives.filter(
      row =>
        row.category === "manager"
    ).length === 12,

    "All twelve manager superlatives are prepared"
  );

  check(
    archive.superlatives.filter(
      row =>
        row.category === "player"
    ).length === 10,

    "All ten player superlatives are prepared"
  );

  check(
    archive.weeklyTrophies.length === 34,

    "Weekly GOAT and BUM trophies are preserved"
  );

  check(
    archive.header.status === "draft" &&
    archive.header.commissioner_approved
      === false,

    "Prepared archive remains an unapproved draft"
  );

  check(
    prepared.reviewRequired &&
    prepared.reviewPlan
      .commissionerApprovalRequired,

    "Commissioner review is required"
  );

  check(
    prepared.reviewPlan
      .pendingAwards.length ===
      archive.awards.filter(
        row =>
          row.status === "awaiting-review"
      ).length,

    "Commissioner review lists all pending awards"
  );

  check(
    !prepared.readyForPublication &&
    !prepared.documentaryHandoffReady,

    "Unapproved archive cannot publish or generate documentary"
  );

  check(
    fingerprintSeasonArchive(
      archive
    ) === fingerprint,

    "Archive fingerprint matches prepared payload"
  );

  assertNoExternalActions(
    prepared
  );

  check(
    true,

    "Preparation performs no external requests or writes"
  );

  // ----------------------------------
  // Finalization boundary
  // ----------------------------------

  const exactBoundary =
    planPostseasonProcessing({
      ...input,

      now:
        date(
          "2027-01-07T00:00:00Z"
        ),
    });

  check(
    exactBoundary.status ===
      "prepared-for-review",

    "Verified processing is eligible at the safety boundary"
  );

  // ----------------------------------
  // Duplicate processing protection
  // ----------------------------------

  const repeated =
    planPostseasonProcessing(
      input
    );

  check(
    repeated.fingerprint ===
      fingerprint &&

    repeated.reviewPlan?.reviewKey ===
      prepared.reviewPlan.reviewKey,

    "Identical inputs produce the same archive and review identity"
  );

  for (
    const status
    of [
      "draft",
      "verified",
      "published",
    ] as const
  ) {
    const duplicate =
      planPostseasonProcessing({
        ...input,

        existingArchives: [
          {
            season: 2026,

            fingerprint,

            status,
          },
        ],
      });

    check(
      duplicate.status ===
        "already-prepared" &&

      duplicate.archive === null &&

      duplicate.reviewPlan === null,

      `Existing ${status} archive is not prepared again`
    );

    assertNoExternalActions(
      duplicate
    );
  }

  const changed =
    planPostseasonProcessing({
      ...input,

      existingArchives: [
        {
          season: 2026,

          fingerprint:
            "a".repeat(64),

          status: "published",
        },
      ],
    });

  check(
    changed.status ===
      "revision-review-required" &&

    changed.archive === null,

    "Changed results cannot overwrite a published archive"
  );

  check(
    planPostseasonProcessing({
      ...input,

      existingArchives: [
        {
          season: 2026,

          fingerprint,

          status: "superseded",
        },
      ],
    }).status ===
      "revision-review-required",

    "Superseded archive cannot be silently restored"
  );

  check(
    planPostseasonProcessing({
      ...input,

      existingArchives: [
        {
          season: 2026,

          fingerprint:
            "invalid-fingerprint",

          status: "draft",
        },
      ],
    }).status === "blocked",

    "Invalid existing archive fingerprint is rejected"
  );

  check(
    planPostseasonProcessing({
      ...input,

      existingArchives: [
        {
          season: 2026,

          fingerprint,

          status: "draft",
        },

        {
          season: 2026,

          fingerprint:
            "b".repeat(64),

          status: "published",
        },
      ],
    }).status === "blocked",

    "Multiple active revisions require reconciliation"
  );

  check(
    planPostseasonProcessing({
      ...input,

      existingArchives: [
        {
          season: 2025,

          fingerprint,

          status: "published",
        },
      ],
    }).status ===
      "prepared-for-review",

    "Other seasons do not block the requested archive"
  );

  // ----------------------------------
  // Underlying statistical validation
  // ----------------------------------

  const missingGame =
    archiveFixture();

  missingGame.seasonInput = {
    ...missingGame.seasonInput,

    games:
      missingGame.seasonInput.games
        .slice(1),
  };

  check(
    planPostseasonProcessing({
      ...input,

      archiveInput:
        missingGame,
    }).status === "blocked",

    "Incomplete games fail the real archive engine"
  );

  const missingPlayer =
    archiveFixture();

  missingPlayer.performances =
    missingPlayer.performances
      .slice(1);

  check(
    planPostseasonProcessing({
      ...input,

      archiveInput:
        missingPlayer,
    }).status === "blocked",

    "Incomplete lineup scores fail the real archive engine"
  );

  const unauthorized =
    archiveFixture();

  unauthorized.sourceAccessAuthorized =
    false;

  check(
    planPostseasonProcessing({
      ...input,

      archiveInput:
        unauthorized,
    }).status === "blocked",

    "Archive authorization is independently enforced"
  );

  // ----------------------------------
  // Historical season support
  // ----------------------------------

  const inaugural =
    planPostseasonProcessing({
      season: 2020,

      now:
        date(
          "2021-01-10T18:00:00Z"
        ),

      evidence: {
        ...evidence,

        season: 2020,

        championshipWeek: 16,

        championshipEndDate:
          "2020-12-28",
      },

      archiveInput:
        archiveFixture(2020),

      existingArchives: [],
    });

  check(
    inaugural.status ===
      "prepared-for-review",

    "Inaugural 2020 season supports its shorter NFL calendar"
  );

  check(
    inaugural.archive?.weeks.length
      === 16,

    "2020 archive retains its correct championship week"
  );

  // ----------------------------------
  // Scheduled readiness safeguards
  // ----------------------------------

  const scheduled =
    getScheduledPostseasonStatus(
      date("2027-01-10T18:00:00Z")
    );

  check(
    scheduled.calendar.activeSeason
      === 2026,

    "Scheduled January job targets the correct fantasy season"
  );

  check(
    scheduled.status ===
      "blocked-pending-production-activation",

    "Scheduled job remains blocked before production activation"
  );

  assert.deepEqual(
    scheduled.seasonCandidates,
    [2026, 2025]
  );

  check(
    true,

    "Scheduled readiness exposes current and previous season candidates"
  );

  check(
    !POSTSEASON_POLICY
      .productionRetrievalEnabled &&

    !POSTSEASON_POLICY
      .automaticStorageEnabled &&

    !POSTSEASON_POLICY
      .automaticPublicationEnabled &&

    !POSTSEASON_POLICY
      .automaticEmailEnabled &&

    !POSTSEASON_POLICY
      .automaticDocumentaryEnabled,

    "All production activation switches remain disabled"
  );

  assertNoExternalActions(
    scheduled
  );

  // ----------------------------------
  // Cron endpoint authentication
  // ----------------------------------

  const previousSecret =
    process.env.CRON_SECRET;

  try {
    process.env.CRON_SECRET =
      "fictional-ci-postseason-secret";

    const missing =
      await postseasonCron(
        new NextRequest(
          "http://localhost/api/cron/season-finale"
        )
      );

    check(
      missing.status === 401,

      "Cron rejects missing authorization"
    );

    const wrong =
      await postseasonCron(
        new NextRequest(
          "http://localhost/api/cron/season-finale",
          {
            headers: {
              authorization:
                "Bearer incorrect-secret",
            },
          }
        )
      );

    check(
      wrong.status === 401,

      "Cron rejects incorrect authorization"
    );

    const valid =
      await postseasonCron(
        new NextRequest(
          "http://localhost/api/cron/season-finale",
          {
            headers: {
              authorization:
                "Bearer fictional-ci-postseason-secret",
            },
          }
        )
      );

    check(
      valid.status === 200,

      "Authorized cron readiness check succeeds"
    );

    const body =
      await valid.json();

    check(
      body.executionMode ===
        "readiness-check-only",

      "Cron cannot invoke live postseason processing"
    );

    check(
      body.status ===
        "blocked-pending-production-activation",

      "Cron reports production activation blocker"
    );

    check(
      valid.headers
        .get("cache-control")
        ?.includes("no-store")
        === true,

      "Cron readiness responses cannot be cached"
    );

    assertNoExternalActions(
      body
    );

    delete process.env.CRON_SECRET;

    const unconfigured =
      await postseasonCron(
        new NextRequest(
          "http://localhost/api/cron/season-finale"
        )
      );

    check(
      unconfigured.status === 401,

      "Cron fails closed when secret is not configured"
    );

  } finally {
    if (
      previousSecret === undefined
    ) {
      delete process.env.CRON_SECRET;

    } else {
      process.env.CRON_SECRET =
        previousSecret;
    }
  }

  // ----------------------------------
  // Vercel schedule verification
  // ----------------------------------

  const vercel =
    JSON.parse(
      readFileSync(
        "vercel.json",
        "utf8"
      )
    ) as {
      crons: {
        path: string;
        schedule: string;
      }[];
    };

  const expectedSchedules = [
    {
      path:
        "/api/cron/weekly-update",

      schedule:
        "0 16 * * 3",
    },

    {
      path:
        "/api/cron/blti-refresh",

      schedule:
        "0 17 * * 3",
    },

    {
      path:
        "/api/cron/season-finale",

      schedule:
        "0 18 * * 3",
    },
  ];

  for (
    const expected
    of expectedSchedules
  ) {
    const matches =
      vercel.crons.filter(
        cron =>
          cron.path === expected.path
      );

    check(
      matches.length === 1 &&

      matches[0].schedule ===
        expected.schedule,

      `Exactly one correct schedule for ${expected.path}`
    );
  }

  console.log("");

  console.log(
    `SUCCESS: ${passed} postseason verification checks passed.`
  );

  console.log(
    "Yahoo requests: 0"
  );

  console.log(
    "AI requests: 0"
  );

  console.log(
    "Database writes: 0"
  );

  console.log(
    "Emails sent: 0"
  );

  console.log(
    "Documentaries generated: 0"
  );
}

main().catch(error => {
  console.error(error);

  process.exitCode = 1;
});