import assert from "node:assert/strict";

import {
  readFileSync,
  existsSync,
} from "node:fs";

import {
  FIRST_SEASON,
  getCurrentArchiveSeason,
  getSeasonRecaps,
} from "../app/season-recaps";

import {
  SEASON_AWARD_DEFINITIONS,
  createPendingSeasonAwards,
} from "../lib/season-award-types";

import {
  SEASON_AWARD_STATISTICS_POLICY,
} from "../lib/season-award-statistics";

import {
  WEEKLY_TROPHY_POLICY,
} from "../lib/weekly-trophy-collection";

import {
  MANAGER_COLLECTION_POLICY,
  MANAGER_SUPERLATIVE_CATEGORIES,
} from "../lib/manager-superlative-collection";

import {
  PLAYER_COLLECTION_POLICY,
  PLAYER_SUPERLATIVE_CATEGORIES,
} from "../lib/player-superlative-collection";

import {
  POSTSEASON_POLICY,
  getPostseasonCalendar,
  getScheduledPostseasonStatus,
  planPostseasonProcessing,
} from "../lib/postseason-processing";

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

function read(
  path: string
): string {
  assert.ok(
    existsSync(path),
    `Required file is missing: ${path}`
  );

  return readFileSync(
    path,
    "utf8"
  );
}

function date(
  value: string
): Date {
  return new Date(value);
}

function verifyUniqueIds(
  rows: readonly {
    id: string;
  }[],
  description: string
) {
  check(
    new Set(
      rows.map(row => row.id)
    ).size === rows.length,

    description
  );
}

function verifyAwardDefinitions() {
  console.log("");
  console.log(
    "=== ANNUAL AWARD DEFINITIONS ==="
  );

  check(
    FIRST_SEASON === 2020,

    "League history begins in 2020"
  );

  check(
    SEASON_AWARD_DEFINITIONS.length
      === 14,

    "Fourteen official annual awards"
  );

  verifyUniqueIds(
    SEASON_AWARD_DEFINITIONS,

    "Annual award identifiers are unique"
  );

  check(
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.group === "honors"
    ).length === 8,

    "Eight annual honor categories"
  );

  check(
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.group === "shame"
    ).length === 6,

    "Six Hall of Shame categories"
  );

  check(
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.method === "automatic"
    ).length === 7,

    "Seven statistical annual awards"
  );

  check(
    SEASON_AWARD_DEFINITIONS.filter(
      award => award.method === "review"
    ).length === 7,

    "Seven commissioner-reviewed annual awards"
  );

  for (
    const id of [
      "goat-of-year",
      "bum-of-year",
    ]
  ) {
    const award =
      SEASON_AWARD_DEFINITIONS.find(
        row => row.id === id
      );

    assert.ok(award);

    check(
      award.method === "automatic",

      `${id} uses statistical calculations`
    );

    check(
      /regular-season/i.test(
        award.description
      ) &&

      /trophies/i.test(
        award.description
      ),

      `${id} uses regular-season trophy totals`
    );
  }

  for (
    const year of [
      2020,
      2026,
      2027,
      2030,
    ]
  ) {
    const pending =
      createPendingSeasonAwards(
        year,
        false
      );

    check(
      pending.length === 14,

      `${year} contains all annual award categories`
    );

    check(
      pending.every(
        award =>
          award.season === year &&
          award.recipients.length === 0
      ),

      `${year} does not fabricate award recipients`
    );

    check(
      pending.every(
        award =>
          award.status !== "approved" &&
          award.status !== "calculated"
      ),

      `${year} unfinished awards cannot appear finalized`
    );
  }
}

function verifyCollections() {
  console.log("");
  console.log(
    "=== HISTORICAL COLLECTIONS ==="
  );

  check(
    MANAGER_SUPERLATIVE_CATEGORIES.length
      === 12,

    "Twelve manager superlative categories"
  );

  check(
    PLAYER_SUPERLATIVE_CATEGORIES.length
      === 10,

    "Ten player superlative categories"
  );

  verifyUniqueIds(
    MANAGER_SUPERLATIVE_CATEGORIES,

    "Manager superlative identifiers are unique"
  );

  verifyUniqueIds(
    PLAYER_SUPERLATIVE_CATEGORIES,

    "Player superlative identifiers are unique"
  );

  check(
    MANAGER_SUPERLATIVE_CATEGORIES.filter(
      row => row.scope === "regular-season"
    ).length === 10,

    "Ten manager categories use regular-season statistics"
  );

  check(
    MANAGER_SUPERLATIVE_CATEGORIES.filter(
      row => row.scope === "combined"
    ).length === 2,

    "Two manager categories include championship playoffs"
  );

  check(
    PLAYER_SUPERLATIVE_CATEGORIES.filter(
      row => row.scope === "combined"
    ).length === 8,

    "Eight player categories use combined statistics"
  );

  check(
    PLAYER_SUPERLATIVE_CATEGORIES.filter(
      row => row.scope === "regular-season"
    ).length === 1,

    "One player category uses regular-season statistics"
  );

  check(
    PLAYER_SUPERLATIVE_CATEGORIES.filter(
      row => row.scope === "playoffs"
    ).length === 1,

    "One player category uses championship playoff statistics"
  );

  check(
    WEEKLY_TROPHY_POLICY.sharedTrophies
      === true,

    "Shared weekly trophy winners are preserved"
  );

  check(
    WEEKLY_TROPHY_POLICY
      .annualTrophiesRegularSeasonOnly
      === true,

    "Annual trophy totals exclude playoff trophies"
  );

  check(
    WEEKLY_TROPHY_POLICY
      .includeConsolationGames
      === false,

    "Weekly trophy calculations exclude consolation games"
  );

  check(
    SEASON_AWARD_STATISTICS_POLICY
      .includeConsolationGames
      === false,

    "Annual statistics exclude consolation games"
  );

  check(
    SEASON_AWARD_STATISTICS_POLICY
      .includeChampionshipPlayoffs
      === true,

    "Combined statistics include championship playoffs"
  );
}

function verifyCalendar() {
  console.log("");
  console.log(
    "=== ANNUAL ROLLOVER ==="
  );

  const boundaries = [
    {
      timestamp:
        "2026-12-31T23:59:59Z",

      expected: 2026,
    },
    {
      timestamp:
        "2027-01-01T00:00:00Z",

      expected: 2026,
    },
    {
      timestamp:
        "2027-01-15T18:00:00Z",

      expected: 2026,
    },
    {
      timestamp:
        "2027-08-31T23:59:59Z",

      expected: 2026,
    },
    {
      timestamp:
        "2027-09-01T05:59:59Z",

      expected: 2026,
    },
    {
      timestamp:
        "2027-09-01T06:00:00Z",

      expected: 2027,
    },
    {
      timestamp:
        "2028-01-15T18:00:00Z",

      expected: 2027,
    },
    {
      timestamp:
        "2030-09-01T06:00:00Z",

      expected: 2030,
    },
  ];

  for (const boundary of boundaries) {
    const now =
      date(boundary.timestamp);

    const current =
      getCurrentArchiveSeason(now);

    const postseason =
      getPostseasonCalendar(now);

    const recaps =
      getSeasonRecaps(now);

    const years =
      recaps.map(recap => recap.year);

    check(
      current === boundary.expected &&

      postseason.activeSeason ===
        boundary.expected &&

      years[0] === boundary.expected,

      `All season calendars agree at ${boundary.timestamp}`
    );

    assert.deepEqual(
      years,

      postseason.archiveYears
    );

    check(
      years.length ===
        boundary.expected -
        FIRST_SEASON + 1,

      `All historical seasons are preserved at ${boundary.timestamp}`
    );

    check(
      new Set(years).size ===
        years.length &&

      years[years.length - 1] ===
        FIRST_SEASON,

      `Archive years remain unique and complete at ${boundary.timestamp}`
    );

    check(
      years.every(
        (year, index) =>
          year ===
            boundary.expected - index
      ),

      `Archive years remain contiguous at ${boundary.timestamp}`
    );
  }
}

function verifyPublicationSafeguards() {
  console.log("");
  console.log(
    "=== PUBLICATION SAFEGUARDS ==="
  );

  check(
    SEASON_AWARD_STATISTICS_POLICY
      .automaticPublicationEnabled
      === false,

    "Annual statistical publication remains disabled"
  );

  check(
    WEEKLY_TROPHY_POLICY
      .productionRetrievalEnabled
      === false &&

    WEEKLY_TROPHY_POLICY
      .automaticPublicationEnabled
      === false,

    "Weekly trophy production access remains disabled"
  );

  check(
    MANAGER_COLLECTION_POLICY
      .productionRetrievalEnabled
      === false &&

    MANAGER_COLLECTION_POLICY
      .automaticPublicationEnabled
      === false,

    "Manager collection production access remains disabled"
  );

  check(
    PLAYER_COLLECTION_POLICY
      .productionRetrievalEnabled
      === false &&

    PLAYER_COLLECTION_POLICY
      .automaticPublicationEnabled
      === false,

    "Player collection production access remains disabled"
  );

  check(
    POSTSEASON_POLICY
      .productionRetrievalEnabled
      === false &&

    POSTSEASON_POLICY
      .automaticStorageEnabled
      === false &&

    POSTSEASON_POLICY
      .automaticPublicationEnabled
      === false &&

    POSTSEASON_POLICY
      .automaticEmailEnabled
      === false &&

    POSTSEASON_POLICY
      .automaticDocumentaryEnabled
      === false,

    "All postseason production actions remain disabled"
  );

  const readiness =
    getScheduledPostseasonStatus(
      date(
        "2027-01-15T18:00:00Z"
      )
    );

  check(
    readiness.status ===
      "blocked-pending-production-activation",

    "Scheduled postseason job remains a readiness check"
  );

  check(
    readiness.calendar.activeSeason
      === 2026,

    "January readiness check retains correct fantasy season"
  );

  check(
    readiness.yahooRequests === 0 &&
    readiness.aiRequests === 0 &&
    readiness.databaseWrites === 0 &&
    readiness.emailsSent === 0 &&
    readiness.documentariesGenerated === 0,

    "Scheduled readiness performs no external production actions"
  );

  const missingEvidence =
    planPostseasonProcessing({
      season: 2026,

      now:
        date(
          "2027-01-15T18:00:00Z"
        ),

      evidence: null,

      archiveInput: null,
    });

  check(
    missingEvidence.status === "waiting" &&

    missingEvidence.archive === null &&

    missingEvidence.reviewPlan === null &&

    missingEvidence.readyForPublication
      === false &&

    missingEvidence.documentaryHandoffReady
      === false,

    "Missing evidence cannot produce an archive or documentary"
  );

  check(
    missingEvidence.yahooRequests === 0 &&
    missingEvidence.aiRequests === 0 &&
    missingEvidence.databaseWrites === 0 &&
    missingEvidence.emailsSent === 0 &&
    missingEvidence.documentariesGenerated === 0,

    "Blocked preparation performs no external production actions"
  );
}

function verifyWebsiteIntegration() {
  console.log("");
  console.log(
    "=== WEBSITE INTEGRATION ==="
  );

  const routes = [
    "app/awards/page.tsx",
    "app/awards/weekly/page.tsx",
    "app/awards/managers/page.tsx",
    "app/awards/players/page.tsx",
    "app/seasons/page.tsx",
    "app/seasons/[year]/page.tsx",
    "app/records/page.tsx",
    "app/rafters/page.tsx",
    "app/newsletters/page.tsx",
  ];

  for (const route of routes) {
    check(
      existsSync(route),

      `Required website route exists: ${route}`
    );
  }

  const directory =
    read(
      "app/seasons/page.tsx"
    );

  check(
    directory.includes(
      "HistoricalSeasonDirectory"
    ),

    "All Seasons route retains historical directory"
  );

  check(
    !directory.includes(
      "SeasonYearPage"
    ),

    "Directory and individual season routes remain separate"
  );

  const individual =
    read(
      "app/seasons/[year]/page.tsx"
    );

  check(
    individual.includes(
      "SeasonHistoricalCollections"
    ),

    "Individual season route includes historical collections"
  );

  check(
    individual.includes(
      "notFound"
    ),

    "Individual season route handles invalid years"
  );

  const collectionComponent =
    read(
      "app/components/season-historical-collections.tsx"
    );

  const sections = [
    "season-finale",
    "season-overview",
    "standings",
    "playoffs",
    "season-awards",
    "hall-of-shame",
    "weekly-trophies",
    "manager-superlatives",
    "player-superlatives",
    "archive-information",
  ];

  for (const section of sections) {
    check(
      individual.includes(
        `#${section}`
      ),

      `Season navigation includes ${section}`
    );

    check(
      individual.includes(
        `id="${section}"`
      ) ||

      collectionComponent.includes(
        `id="${section}"`
      ),

      `Season archive contains ${section} section`
    );
  }

  for (
    const route of [
      "/awards",
      "/awards/weekly",
      "/awards/managers",
      "/awards/players",
      "/records",
      "/rafters",
      "/newsletters",
    ]
  ) {
    check(
      directory.includes(
        `"${route}"`
      ),

      `Historical directory links to ${route}`
    );

    check(
      individual.includes(
        `"${route}"`
      ),

      `Individual season links to ${route}`
    );
  }
}

function verifyDatabaseInfrastructure() {
  console.log("");
  console.log(
    "=== DATABASE INFRASTRUCTURE ==="
  );

  const migrations = [
    "supabase/007_season_archive_storage.sql",
    "supabase/008_season_archive_atomic_writer.sql",
    "supabase/009_season_archive_reader.sql",
    "supabase/010_season_archive_recipient_identity.sql",
  ];

  for (const migration of migrations) {
    check(
      read(migration).trim().length > 0,

      `Archive migration exists: ${migration}`
    );
  }

  const storage =
    read(migrations[0]);

  const tables = [
    "season_archives",
    "season_archive_managers",
    "season_archive_weeks",
    "season_archive_weekly_trophies",
    "season_archive_awards",
    "season_archive_award_recipients",
    "season_archive_superlatives",
    "season_archive_events",
  ];

  for (const table of tables) {
    check(
      storage.includes(table),

      `Archive storage includes ${table}`
    );
  }

  const writer =
    read(migrations[1]);

  check(
    writer.includes(
      "season_archive_write"
    ),

    "Atomic archive writer exists"
  );

  const reader =
    read(migrations[2]);

  check(
    reader.includes(
      "season_archive_read"
    ) &&

    reader.includes(
      "season_archive_list"
    ),

    "Published archive reader and directory exist"
  );

  const identity =
    read(migrations[3]);

  check(
    /coalesce\s*\(\s*week\s*,\s*0\s*\)/i
      .test(identity),

    "Award recipient identity preserves performance week"
  );
}

function verifySchedules() {
  console.log("");
  console.log(
    "=== SCHEDULED PROCESSING ==="
  );

  const configuration =
    JSON.parse(
      read("vercel.json")
    ) as {
      crons: {
        path: string;
        schedule: string;
      }[];
    };

  const expected = [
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

  for (const job of expected) {
    const matches =
      configuration.crons.filter(
        cron =>
          cron.path === job.path
      );

    check(
      matches.length === 1 &&

      matches[0].schedule ===
        job.schedule,

      `Exactly one correct schedule for ${job.path}`
    );
  }

  const cron =
    read(
      "app/api/cron/season-finale/route.ts"
    );

  check(
    cron.includes(
      "CRON_SECRET"
    ) &&

    cron.includes(
      "timingSafeEqual"
    ),

    "Postseason cron authentication remains enforced"
  );

  check(
    cron.includes(
      "getScheduledPostseasonStatus"
    ) &&

    cron.includes(
      "readiness-check-only"
    ),

    "Postseason cron uses readiness coordinator"
  );

  check(
    !cron.includes(
      "prepareSeasonFinale"
    ),

    "Scheduled endpoint does not invoke legacy live retrieval"
  );
}

function verifyRegressionCoverage() {
  console.log("");
  console.log(
    "=== REGRESSION COVERAGE ==="
  );

  const scripts = [
    "scripts/run-league-tests.ts",
    "scripts/test-season-award-statistics.ts",
    "scripts/test-season-superlatives.ts",
    "scripts/test-season-archive-preparation.ts",
    "scripts/test-season-archive-integration.ts",
    "scripts/test-weekly-trophy-collection.ts",
    "scripts/test-postseason-processing.ts",
  ];

  for (const script of scripts) {
    check(
      existsSync(script),

      `Regression suite exists: ${script}`
    );
  }

  const workflows = [
    "annual-awards-showcase-test.yml",
    "weekly-trophy-collection-test.yml",
    "manager-superlative-showcase-test.yml",
    "player-superlative-showcase-test.yml",
    "season-archive-storage-test.yml",
    "season-archive-atomic-writer-test.yml",
    "season-archive-reader-test.yml",
    "season-archive-integration-test.yml",
    "website-browser-verification.yml",
    "individual-season-archive-test.yml",
    "postseason-processing-test.yml",
  ];

  for (const workflow of workflows) {
    check(
      existsSync(
        `.github/workflows/${workflow}`
      ),

      `Independent verification workflow exists: ${workflow}`
    );
  }
}

function main() {
  console.log(
    "THE BOYS LEAGUE HQ"
  );

  console.log(
    "Final Historical System Integration"
  );

  verifyAwardDefinitions();

  verifyCollections();

  verifyCalendar();

  verifyPublicationSafeguards();

  verifyWebsiteIntegration();

  verifyDatabaseInfrastructure();

  verifySchedules();

  verifyRegressionCoverage();

  console.log("");

  console.log(
    `SUCCESS: ${passed} cross-system verification checks passed.`
  );

  console.log(
    "Production Yahoo requests: 0"
  );

  console.log(
    "Production AI requests: 0"
  );

  console.log(
    "Production database writes: 0"
  );

  console.log(
    "Emails sent: 0"
  );

  console.log(
    "Documentaries generated: 0"
  );
}

try {
  main();

} catch (error) {
  console.error(error);

  process.exitCode = 1;
}