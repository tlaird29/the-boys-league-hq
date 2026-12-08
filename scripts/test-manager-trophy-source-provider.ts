import assert from "node:assert/strict";

import {
  ACTIVE_MANAGERS,
} from "../lib/league-managers";

import {
  SEASON_AWARD_DEFINITIONS,
  type SeasonAward,
} from "../lib/season-award-types";

import {
  MANAGER_SUPERLATIVE_CATEGORIES,
  type ManagerSuperlativeEdition,
} from "../lib/manager-superlative-collection";

import type {
  WeeklyTrophyEdition,
} from "../lib/weekly-trophy-collection";

import {
  buildWeeklyTrophySource,
} from "../lib/manager-trophy-weekly-source";

import {
  buildAnnualTrophySource,
  type AnnualTrophyEdition,
} from "../lib/manager-trophy-annual-source";

import {
  buildSuperlativeTrophySource,
} from "../lib/manager-trophy-superlative-source";

import {
  getExpectedTrophySeasons,
  buildManagerTrophySources,
  buildHistoricalManagerTrophyCase,
  MANAGER_TROPHY_SOURCE_POLICY,
} from "../lib/manager-trophy-source-provider";

const season = 2020;
const manager = ACTIVE_MANAGERS[0];

const participants = ACTIVE_MANAGERS
  .slice(0, 8)
  .map((item, index) => ({
    managerId: item.id,
    managerName: item.name,
    teamName: `Fictional Team ${index + 1}`,
  }));

const weekly: WeeklyTrophyEdition = {
  season,
  seasonComplete: true,
  historicalCoverageVerified: true,
  publicationAuthorized: true,
  startWeek: 1,
  regularSeasonEndWeek: 1,
  championshipWeek: 4,

  managers: participants.map(item => ({
    ...item,
    regularSeasonGoatTrophies:
      item.managerId === participants[0].managerId
        ? 1 : 0,
    regularSeasonBumTrophies:
      item.managerId === participants[1].managerId
        ? 1 : 0,
    playoffGoatTrophies:
      item.managerId === participants[0].managerId
        ? 3 : 0,
    playoffBumTrophies:
      item.managerId === participants[1].managerId
        ? 3 : 0,
  })),

  weeks: [1, 2, 3, 4].map(week => ({
    week,
    isPlayoffs: week > 1,
    teamCount: week === 1
      ? 8
      : 16 / Math.pow(2, week - 1),
    highestScore: 150,
    lowestScore: 80,
  })),

  weeklyTrophies: [1, 2, 3, 4].flatMap(
    week => [
      {
        ...participants[0],
        week,
        trophyType: "goat" as const,
        score: 150,
        isPlayoffs: week > 1,
      },
      {
        ...participants[1],
        week,
        trophyType: "bum" as const,
        score: 80,
        isPlayoffs: week > 1,
      },
    ]
  ),
};

const weeklySource =
  buildWeeklyTrophySource(weekly);

assert.equal(weeklySource.complete, true);
assert.equal(weeklySource.awards.length, 8);

assert.equal(
  weeklySource.awards.filter(
    award => award.awardId === "weekly-goat"
  ).length,
  4
);

assert.equal(
  buildWeeklyTrophySource({
    ...weekly,
    publicationAuthorized: false,
  }).complete,
  false
);

assert.equal(
  buildWeeklyTrophySource({
    ...weekly,
    weeks: [],
  }).complete,
  false
);

console.log("PASS: Weekly source conversion");

const annualAwards: SeasonAward[] =
  SEASON_AWARD_DEFINITIONS.map(
    definition => ({
      ...definition,
      season,
      status:
        definition.method === "automatic"
          ? "calculated"
          : "approved",
      recipients: [
        {
          ...participants[0],
          evidence: "Fictional regression fixture.",
        },
      ],
      explanation: "Fictional test award.",
    })
  );

const annual: AnnualTrophyEdition = {
  season,
  seasonComplete: true,
  historicalCoverageVerified: true,
  publicationAuthorized: true,
  awards: annualAwards,
};

const annualSource =
  buildAnnualTrophySource(annual);

assert.equal(annualSource.complete, true);

assert.equal(
  annualSource.awards.length,
  SEASON_AWARD_DEFINITIONS.length - 1
);

assert.equal(
  annualSource.awards.some(
    award => award.awardId === "champion"
  ),
  false
);

assert.equal(
  buildAnnualTrophySource({
    ...annual,
    publicationAuthorized: false,
  }).complete,
  false
);

assert.equal(
  buildAnnualTrophySource({
    ...annual,
    awards: annualAwards.map(award =>
      award.method === "review"
        ? {
            ...award,
            status: "awaiting-review",
          }
        : award
    ),
  }).complete,
  false
);

assert.equal(
  buildAnnualTrophySource({
    ...annual,
    awards: annualAwards.slice(1),
  }).complete,
  false
);

console.log("PASS: Annual source conversion");
console.log("PASS: Championship duplication protection");
console.log("PASS: Annual approval protection");

const superlatives: ManagerSuperlativeEdition = {
  season,
  seasonComplete: true,
  historicalCoverageVerified: true,
  publicationAuthorized: true,
  startWeek: 1,
  regularSeasonEndWeek: 1,
  championshipWeek: 4,
  managers: participants,

  superlatives:
    MANAGER_SUPERLATIVE_CATEGORIES.map(
      definition => ({
        ...definition,
        status: "calculated" as const,
        winners: [
          {
            ...participants[0],
            value: 1,
            ...(definition.scope === "combined"
              ? {
                  week: 1,
                  isPlayoffs: false,
                  opponentManagerId:
                    participants[1].managerId,
                  opponentTeamName:
                    participants[1].teamName,
                }
              : {}),
          },
        ],
      })
    ),
};

const superlativeSource =
  buildSuperlativeTrophySource(superlatives);

assert.equal(
  superlativeSource.complete,
  true
);

assert.equal(
  superlativeSource.awards.length,
  MANAGER_SUPERLATIVE_CATEGORIES.length
);

assert.equal(
  buildSuperlativeTrophySource({
    ...superlatives,
    historicalCoverageVerified: false,
  }).complete,
  false
);

assert.equal(
  buildSuperlativeTrophySource({
    ...superlatives,
    superlatives: [],
  }).complete,
  false
);

console.log("PASS: Superlative source conversion");

assert.deepEqual(
  getExpectedTrophySeasons(2025),
  [2020, 2021, 2022, 2023, 2024, 2025]
);

assert.deepEqual(
  getExpectedTrophySeasons(2019),
  []
);

assert.deepEqual(
  getExpectedTrophySeasons(2025.5),
  []
);

const sources = buildManagerTrophySources({
  lastCompletedSeason: season,
  publicationAuthorized: true,
  weeklyEditions: [weekly],
  annualEditions: [annual],
  superlativeEditions: [superlatives],
});

assert.equal(
  sources.historicalCoverage?.weekly?.[0].complete,
  true
);

assert.equal(
  sources.historicalCoverage?.annual?.[0].complete,
  true
);

assert.equal(
  sources.historicalCoverage
    ?.superlatives?.[0].complete,
  true
);

const blocked = buildManagerTrophySources({
  lastCompletedSeason: season,
  publicationAuthorized: false,
  weeklyEditions: [weekly],
  annualEditions: [annual],
  superlativeEditions: [superlatives],
});

assert.deepEqual(
  blocked.historicalCoverage?.weekly,
  []
);

assert.deepEqual(
  blocked.historicalCoverage?.annual,
  []
);

assert.deepEqual(
  blocked.historicalCoverage?.superlatives,
  []
);

const unpublished =
  buildHistoricalManagerTrophyCase(
    null,
    manager.id,
    {
      lastCompletedSeason: season,
      publicationAuthorized: false,
      weeklyEditions: [weekly],
      annualEditions: [annual],
      superlativeEditions: [superlatives],
    }
  );

assert.equal(unpublished.complete, false);
assert.equal(unpublished.total, null);
assert.equal(unpublished.trophies.length, 0);

assert.equal(
  MANAGER_TROPHY_SOURCE_POLICY
    .productionRetrievalEnabled,
  false
);

assert.equal(
  MANAGER_TROPHY_SOURCE_POLICY
    .automaticPublicationEnabled,
  false
);

console.log("PASS: Unified historical source provider");
console.log("PASS: Publication authorization protection");
console.log("PASS: Production retrieval remains disabled");
console.log("All historical trophy source tests passed.");
