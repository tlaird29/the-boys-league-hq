import assert from "node:assert/strict";

import {
  getLifetimeManagerTrophies,
} from "../lib/manager-trophy-case-adapter";

import type {
  LeagueHistoricalRecords,
} from "../lib/league-data-provider";

import type {
  ManagerTrophy,
} from "../lib/manager-trophy-case";

const managerId = "tyler-laird";

const records = {
  managerProfiles: [
    {
      managerId,
      championships: {
        championships: 1,
        championshipSeasons: [2020],
      },
    },
  ],
  championshipHistory: {
    rafters: [
      {
        year: 2020,
        managerName: "Tyler Laird",
        teamName: "Fictional Test Team",
      },
      {
        year: 2021,
        managerName: "Caleb Burnham",
        teamName: "Other Fictional Team",
      },
    ],
  },
} as unknown as LeagueHistoricalRecords;

const championshipOnly =
  getLifetimeManagerTrophies(
    records,
    managerId
  );

assert.equal(
  championshipOnly.championships.total,
  1
);

assert.equal(championshipOnly.annual.total, null);
assert.equal(championshipOnly.weekly.total, null);
assert.equal(championshipOnly.superlatives.total, null);
assert.equal(championshipOnly.complete, false);
assert.equal(championshipOnly.total, null);

console.log("PASS: Partial historical coverage");

const weeklyAward: ManagerTrophy = {
  managerId,
  awardId: "weekly-goat",
  title: "Fictional GOAT of the Week",
  category: "weekly",
  season: 2025,
  week: 4,
  verified: true,
};

const complete = getLifetimeManagerTrophies(
  records,
  managerId,
  {
    annual: {
      complete: true,
      awards: [],
    },
    weekly: {
      complete: true,
      awards: [weeklyAward, weeklyAward],
    },
    superlatives: {
      complete: true,
      awards: [],
    },
  }
);

assert.equal(complete.complete, true);
assert.equal(complete.total, 2);
assert.equal(complete.weekly.total, 1);
assert.equal(complete.annual.total, 0);

console.log("PASS: Complete lifetime collection");

const unavailable = getLifetimeManagerTrophies(
  null,
  managerId,
  {
    weekly: {
      complete: true,
      awards: [weeklyAward],
    },
  }
);

assert.equal(unavailable.complete, false);
assert.equal(unavailable.weekly.total, null);
assert.equal(unavailable.trophies.length, 0);

console.log("PASS: Unpublished record protection");

const incomplete = getLifetimeManagerTrophies(
  records,
  managerId,
  {
    weekly: {
      complete: false,
      awards: [weeklyAward],
    },
  }
);

assert.equal(incomplete.weekly.total, null);
assert.equal(incomplete.weekly.trophies.length, 0);

console.log("PASS: Incomplete award source protection");

const unknown = getLifetimeManagerTrophies(
  records,
  "unknown-manager"
);

assert.equal(unknown.trophies.length, 0);
assert.equal(unknown.complete, false);

console.log("PASS: Unknown manager protection");

const nullChampionshipRecords = {
  ...records,
  managerProfiles: [
    {
      ...records.managerProfiles[0],
      championships: null,
    },
  ],
} as unknown as LeagueHistoricalRecords;

const nullChampionships =
  getLifetimeManagerTrophies(
    nullChampionshipRecords,
    managerId
  );

assert.equal(
  nullChampionships.championships.total,
  null
);

assert.equal(nullChampionships.complete, false);

console.log("PASS: Nullable championship protection");

const historical = getLifetimeManagerTrophies(
  records,
  managerId,
  {
    historicalCoverage: {
      expectedSeasons: [2025, 2026],
      annual: [
        {
          season: 2025,
          complete: true,
          awards: [],
        },
        {
          season: 2026,
          complete: true,
          awards: [],
        },
      ],
      weekly: [
        {
          season: 2025,
          complete: true,
          awards: [weeklyAward, weeklyAward],
        },
        {
          season: 2026,
          complete: true,
          awards: [],
        },
      ],
      superlatives: [
        {
          season: 2025,
          complete: true,
          awards: [],
        },
        {
          season: 2026,
          complete: true,
          awards: [],
        },
      ],
    },
  }
);

assert.equal(historical.complete, true);
assert.equal(historical.total, 2);
assert.equal(historical.weekly.total, 1);
assert.equal(historical.annual.total, 0);

assert.equal(
  historical.coverage.weekly?.collection.complete,
  true
);

console.log("PASS: Historical coverage integration");

const missingSeason = getLifetimeManagerTrophies(
  records,
  managerId,
  {
    weekly: {
      complete: true,
      awards: [weeklyAward],
    },
    historicalCoverage: {
      expectedSeasons: [2025, 2026],
      weekly: [
        {
          season: 2025,
          complete: true,
          awards: [weeklyAward],
        },
      ],
    },
  }
);

assert.equal(missingSeason.complete, false);
assert.equal(missingSeason.total, null);
assert.equal(missingSeason.weekly.total, null);

assert.deepEqual(
  missingSeason.coverage.weekly?.missingSeasons,
  [2026]
);

console.log("PASS: Missing historical season protection");

const unpublishedHistorical =
  getLifetimeManagerTrophies(
    null,
    managerId,
    {
      historicalCoverage: {
        expectedSeasons: [2025],
        weekly: [
          {
            season: 2025,
            complete: true,
            awards: [weeklyAward],
          },
        ],
      },
    }
  );

assert.equal(unpublishedHistorical.complete, false);
assert.equal(unpublishedHistorical.weekly.total, null);
assert.equal(unpublishedHistorical.trophies.length, 0);

console.log("PASS: Historical publication protection");

const duplicateSeason = getLifetimeManagerTrophies(
  records,
  managerId,
  {
    historicalCoverage: {
      expectedSeasons: [2025],
      weekly: [
        {
          season: 2025,
          complete: true,
          awards: [weeklyAward],
        },
        {
          season: 2025,
          complete: true,
          awards: [weeklyAward],
        },
      ],
    },
  }
);

assert.equal(duplicateSeason.complete, false);
assert.equal(duplicateSeason.weekly.total, null);

assert.deepEqual(
  duplicateSeason.coverage.weekly?.duplicateSeasons,
  [2025]
);

console.log("PASS: Duplicate historical season protection");

console.log("All Trophy Case adapter tests passed.");
