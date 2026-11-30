import assert from "node:assert/strict";

import {
  buildWeeklyTrophyCollection,
  validateTrophyEdition,
  WEEKLY_TROPHY_POLICY,
  type WeeklyTrophyEdition,
  type WeeklyTrophy,
  type TrophyWeek,
  type TrophyManager,
} from "../lib/weekly-trophy-collection";

function fixture(
  season = 2026
): WeeklyTrophyEdition {
  const weeks: TrophyWeek[] = [];

  const trophies: WeeklyTrophy[] = [];

  const managers: TrophyManager[] =
    Array.from(
      { length: 10 },
      (_, index) => ({
        managerId: `manager-${index + 1}`,

        managerName:
          `Fixture Manager ${index + 1}`,

        teamName:
          `Fixture Team ${index + 1}`,

        regularSeasonGoatTrophies: 0,
        regularSeasonBumTrophies: 0,
        playoffGoatTrophies: 0,
        playoffBumTrophies: 0,
      })
    );

  const regularEnd =
    season === 2020 ? 13 : 14;

  const championshipWeek =
    regularEnd + 3;

  for (
    let week = 1;
    week <= championshipWeek;
    week++
  ) {
    const isPlayoffs =
      week > regularEnd;

    const teamCount =
      !isPlayoffs
        ? 10
        : 16 /
          Math.pow(
            2,
            week - regularEnd
          );

    weeks.push({
      week,
      isPlayoffs,
      teamCount,
      highestScore: 150,
      lowestScore: 80,
    });

    const goat = managers[0];

    const bum =
      isPlayoffs
        ? managers[1]
        : managers[9];

    trophies.push({
      week,
      isPlayoffs,
      trophyType: "goat",
      managerId: goat.managerId,
      managerName: goat.managerName,
      teamName: goat.teamName,
      score: 150,
    });

    trophies.push({
      week,
      isPlayoffs,
      trophyType: "bum",
      managerId: bum.managerId,
      managerName: bum.managerName,
      teamName: bum.teamName,
      score: 80,
    });

    if (isPlayoffs) {
      goat.playoffGoatTrophies++;
      bum.playoffBumTrophies++;
    } else {
      goat.regularSeasonGoatTrophies++;
      bum.regularSeasonBumTrophies++;
    }
  }

  return {
    season,
    seasonComplete: true,
    historicalCoverageVerified: true,
    publicationAuthorized: true,
    startWeek: 1,
    regularSeasonEndWeek: regularEnd,
    championshipWeek,
    managers,
    weeks,
    weeklyTrophies: trophies,
  };
}

const edition = fixture();

assert.equal(
  validateTrophyEdition(edition).valid,
  true
);

const empty =
  buildWeeklyTrophyCollection([]);

assert.equal(empty.history.length, 0);

assert.equal(
  empty.availableSeasons.length,
  0
);

assert.equal(
  empty.goatLeaderboard.length,
  0
);

const regular =
  buildWeeklyTrophyCollection(
    [edition],
    { phase: "regular" }
  );

assert.equal(regular.goatCount, 14);
assert.equal(regular.bumCount, 14);

assert.equal(
  regular.goatLeaderboard[0].managerId,
  "manager-1"
);

assert.equal(
  regular.bumLeaderboard[0].managerId,
  "manager-10"
);

assert.equal(
  regular.goatLeaderboard[0].trophyCount,
  14
);

assert.equal(
  regular.bumLeaderboard[0].trophyCount,
  14
);

assert.equal(
  regular.goatLeaderboard[1].rank,
  2
);

assert.equal(
  regular.goatLeaderboard[2].rank,
  2
);

const playoffs =
  buildWeeklyTrophyCollection(
    [edition],
    { phase: "playoffs" }
  );

assert.equal(playoffs.goatCount, 3);
assert.equal(playoffs.bumCount, 3);

assert.equal(
  playoffs.bumLeaderboard[0].managerId,
  "manager-2"
);

const all =
  buildWeeklyTrophyCollection(
    [edition],
    { phase: "all" }
  );

assert.equal(all.history.length, 34);
assert.equal(all.goatCount, 17);
assert.equal(all.bumCount, 17);

const manager =
  buildWeeklyTrophyCollection(
    [edition],
    {
      phase: "all",
      managerId: "manager-1",
    }
  );

assert.equal(manager.goatCount, 17);
assert.equal(manager.bumCount, 0);

assert.equal(
  manager.goatLeaderboard.length,
  10
);

const bumOnly =
  buildWeeklyTrophyCollection(
    [edition],
    { trophyType: "bum" }
  );

assert.equal(bumOnly.goatCount, 0);
assert.equal(bumOnly.bumCount, 17);

const historical = fixture(2020);

assert.equal(
  validateTrophyEdition(historical).valid,
  true
);

const lifetime =
  buildWeeklyTrophyCollection(
    [historical, edition],
    { phase: "regular" }
  );

assert.equal(lifetime.goatCount, 27);
assert.equal(lifetime.bumCount, 27);

assert.deepEqual(
  lifetime.availableSeasons,
  [2026, 2020]
);

const selectedSeason =
  buildWeeklyTrophyCollection(
    [historical, edition],
    {
      season: 2020,
      phase: "regular",
    }
  );

assert.equal(
  selectedSeason.goatCount,
  13
);

assert.equal(
  selectedSeason.bumCount,
  13
);

const missingSeason =
  buildWeeklyTrophyCollection(
    [edition],
    { season: 2025 }
  );

assert.equal(
  missingSeason.selectedSeasonCount,
  0
);

assert.equal(
  missingSeason.goatLeaderboard.length,
  0
);

const shared = fixture();

const sharedManager = shared.managers[2];

sharedManager.regularSeasonGoatTrophies++;

const sharedEdition: WeeklyTrophyEdition = {
  ...shared,

  weeklyTrophies: [
    ...shared.weeklyTrophies,
    {
      week: 1,
      trophyType: "goat",
      managerId: sharedManager.managerId,
      managerName: sharedManager.managerName,
      teamName: "Historical Shared Team",
      score: 150,
      isPlayoffs: false,
    },
  ],
};

assert.equal(
  validateTrophyEdition(sharedEdition).valid,
  true
);

const sharedCollection =
  buildWeeklyTrophyCollection(
    [sharedEdition],
    { phase: "regular" }
  );

assert.equal(
  sharedCollection.goatCount,
  15
);

assert.equal(
  sharedCollection.history.filter(
    trophy =>
      trophy.week === 1 &&
      trophy.trophyType === "goat" &&
      trophy.shared
  ).length,
  2
);

assert.ok(
  sharedCollection.history.some(
    trophy =>
      trophy.teamName ===
      "Historical Shared Team"
  )
);

const duplicateTrophy = {
  ...edition,

  weeklyTrophies: [
    ...edition.weeklyTrophies,
    edition.weeklyTrophies[0],
  ],
};

assert.equal(
  validateTrophyEdition(
    duplicateTrophy
  ).valid,
  false
);

const duplicateSeason =
  buildWeeklyTrophyCollection(
    [edition, edition]
  );

assert.equal(
  duplicateSeason.history.length,
  0
);

assert.deepEqual(
  duplicateSeason.rejectedSeasons,
  [2026]
);

const invalidEditions:
  WeeklyTrophyEdition[] = [
    {
      ...edition,
      seasonComplete: false,
    },
    {
      ...edition,
      historicalCoverageVerified: false,
    },
    {
      ...edition,
      publicationAuthorized: false,
    },
    {
      ...edition,
      season: 2019,
    },
    {
      ...edition,
      weeks: edition.weeks.slice(1),
    },
    {
      ...edition,
      weeklyTrophies:
        edition.weeklyTrophies.slice(1),
    },
    {
      ...edition,

      weeklyTrophies:
        edition.weeklyTrophies.map(
          (trophy, index) =>
            index === 0
              ? {
                  ...trophy,
                  score: 149,
                }
              : trophy
        ),
    },
    {
      ...edition,

      weeklyTrophies:
        edition.weeklyTrophies.map(
          (trophy, index) =>
            index === 0
              ? {
                  ...trophy,
                  isPlayoffs: true,
                }
              : trophy
        ),
    },
    {
      ...edition,

      managers: edition.managers.map(
        (manager, index) =>
          index === 0
            ? {
                ...manager,
                regularSeasonGoatTrophies: 99,
              }
            : manager
      ),
    },
    {
      ...edition,

      weeklyTrophies:
        edition.weeklyTrophies.map(
          (trophy, index) =>
            index === 0
              ? {
                  ...trophy,
                  managerId: "unknown-manager",
                }
              : trophy
        ),
    },
  ];

for (const invalid of invalidEditions) {
  assert.equal(
    validateTrophyEdition(invalid).valid,
    false
  );

  assert.equal(
    buildWeeklyTrophyCollection(
      [invalid]
    ).history.length,
    0
  );
}

const reversed =
  buildWeeklyTrophyCollection([
    {
      ...edition,

      managers:
        [...edition.managers].reverse(),

      weeks:
        [...edition.weeks].reverse(),

      weeklyTrophies:
        [...edition.weeklyTrophies].reverse(),
    },
  ]);

assert.deepEqual(
  reversed.history,
  all.history
);

assert.deepEqual(
  reversed.goatLeaderboard,
  all.goatLeaderboard
);

assert.deepEqual(
  reversed.bumLeaderboard,
  all.bumLeaderboard
);

assert.equal(
  WEEKLY_TROPHY_POLICY
    .annualTrophiesRegularSeasonOnly,
  true
);

assert.equal(
  WEEKLY_TROPHY_POLICY
    .productionRetrievalEnabled,
  false
);

assert.equal(
  WEEKLY_TROPHY_POLICY
    .automaticPublicationEnabled,
  false
);

assert.equal(all.yahooRequests, 0);
assert.equal(all.databaseWrites, 0);
assert.equal(all.aiRequests, 0);
assert.equal(all.emailsSent, 0);

console.log(
  "PASS: Empty collection protection."
);

console.log(
  "PASS: Regular-season trophy totals."
);

console.log(
  "PASS: Playoff trophy separation."
);

console.log(
  "PASS: Individual manager collections."
);

console.log(
  "PASS: Trophy-type filtering."
);

console.log(
  "PASS: Historical season filtering."
);

console.log(
  "PASS: All-time trophy leaderboards."
);

console.log(
  "PASS: Shared trophy recipients."
);

console.log(
  "PASS: Historical team names."
);

console.log(
  "PASS: Shared leaderboard ranks."
);

console.log(
  "PASS: Duplicate season protection."
);

console.log(
  "PASS: Duplicate trophy protection."
);

console.log(
  "PASS: Invalid and unauthorized archive protection."
);

console.log(
  "PASS: Manager trophy reconciliation."
);

console.log(
  "PASS: Deterministic trophy ordering."
);

console.log(
  "PASS: No external requests or database writes."
);

console.log(
  "ALL WEEKLY TROPHY COLLECTION TESTS PASSED."
);