import assert from "node:assert/strict";

import {
  runHistoricalManagerReviewDemo,
} from "../lib/historical-manager-review-demo";

import {
  calculateFictionalCareerStatistics,
  type CareerGame,
  type CareerSeason,
} from "../lib/historical-career-statistics";

const identities =
  runHistoricalManagerReviewDemo("valid");

assert.equal(identities.verified, true);
assert.equal(identities.verifiedSeasonCount, 7);
assert.equal(identities.resolvedTeamAssignments, 70);
assert.equal(identities.unresolvedTeams, 0);
assert.equal(identities.activeManagerCareers.length, 10);
assert.equal(identities.formerManagerCareers.length, 3);

const unresolved =
  runHistoricalManagerReviewDemo("unresolved");

assert.equal(unresolved.verified, false);
assert.equal(unresolved.unresolvedTeams, 1);
assert.equal(unresolved.resolvedTeamAssignments, 69);
assert.equal(unresolved.careers.length, 0);

const suggestedManager =
  unresolved.seasonAudits
    .find(audit => audit.season === 2026)
    ?.unresolved[0]?.suggestedManagerId;

assert.ok(suggestedManager);

const confirmed =
  runHistoricalManagerReviewDemo(
    "unresolved",
    suggestedManager
  );

assert.equal(confirmed.verified, true);
assert.equal(confirmed.confirmationAccepted, true);
assert.equal(confirmed.resolvedTeamAssignments, 70);

const wrongManager =
  identities.careers.find(
    manager => manager.managerId !== suggestedManager
  );

assert.ok(wrongManager);

const incorrect =
  runHistoricalManagerReviewDemo(
    "unresolved",
    wrongManager.managerId
  );

assert.equal(incorrect.confirmationRejected, true);
assert.equal(incorrect.verified, false);

assert.equal(
  runHistoricalManagerReviewDemo("duplicate").verified,
  false
);

assert.equal(
  runHistoricalManagerReviewDemo("missing-season").verified,
  false
);

assert.equal(
  runHistoricalManagerReviewDemo("unresolved")
    .unresolvedTeams,
  1
);

console.log(
  "PASS: Manager review and confirmation regression"
);

function createGame(
  season: number,
  week: number,
  teamA: string,
  teamB: string,
  phase: CareerGame["phase"],
  pointsA = 150,
  pointsB = 100
): CareerGame {
  return {
    season,
    week,
    teamA,
    teamB,
    pointsA,
    pointsB,
    phase,
    completed: true,

    winnerTeamKey:
      pointsA > pointsB
        ? teamA
        : pointsB > pointsA
          ? teamB
          : phase === "regular"
            ? null
            : teamA,
  };
}

function createSeason(
  season: number
): CareerSeason {
  const audit = identities.seasonAudits.find(
    entry => entry.season === season
  );

  assert.ok(audit);

  const teams = audit.resolved
    .map(team => team.teamKey)
    .sort();

  assert.equal(teams.length, 10);

  const regularEnd = season === 2020 ? 13 : 14;

  const completedThrough =
    season === 2026 ? 13 : regularEnd + 3;

  const games: CareerGame[] = [];

  for (
    let week = 1;
    week <= Math.min(regularEnd, completedThrough);
    week++
  ) {
    const rotation = (week - 1) % 10;

    const ordered = [
      ...teams.slice(rotation),
      ...teams.slice(0, rotation),
    ];

    for (let index = 0; index < 10; index += 2) {
      games.push(
        createGame(
          season,
          week,
          ordered[index],
          ordered[index + 1],
          "regular",
          150 + index,
          100 + index
        )
      );
    }
  }

  if (completedThrough > regularEnd) {
    const t = teams;

    games.push(
      createGame(
        season, regularEnd + 1,
        t[0], t[7], "championship"
      ),
      createGame(
        season, regularEnd + 1,
        t[1], t[6], "championship"
      ),
      createGame(
        season, regularEnd + 1,
        t[2], t[5], "championship"
      ),
      createGame(
        season, regularEnd + 1,
        t[3], t[4], "championship"
      ),

      createGame(
        season, regularEnd + 2,
        t[0], t[3], "championship"
      ),
      createGame(
        season, regularEnd + 2,
        t[1], t[2], "championship"
      ),
      createGame(
        season, regularEnd + 2,
        t[4], t[7], "placement"
      ),
      createGame(
        season, regularEnd + 2,
        t[5], t[6], "placement"
      ),

      createGame(
        season, regularEnd + 3,
        t[0], t[1], "championship"
      ),
      createGame(
        season, regularEnd + 3,
        t[2], t[3], "placement"
      ),
      createGame(
        season, regularEnd + 3,
        t[4], t[5], "placement"
      ),
      createGame(
        season, regularEnd + 3,
        t[6], t[7], "placement"
      )
    );
  }

  return {
    season,
    regularSeasonEndWeek: regularEnd,
    completedThroughWeek: completedThrough,
    seasonCompleted:
      completedThrough === regularEnd + 3,
    games,
  };
}

const seasons = identities.expectedSeasons.map(
  createSeason
);

function calculate(
  entries: readonly CareerSeason[] = seasons
) {
  return calculateFictionalCareerStatistics({
    source: "fictional-fixture",
    identities,
    seasons: entries,
  });
}

const result = calculate();

assert.equal(
  result.verified,
  true,
  result.issues.join("\n")
);

assert.equal(result.seasonsAnalyzed, 7);
assert.equal(result.gamesAnalyzed, 552);
assert.equal(result.careers.length, 13);
assert.equal(result.activeManagerCareers.length, 10);
assert.equal(result.formerManagerCareers.length, 3);

if (!result.verified) {
  throw new Error("Career calculation failed.");
}

const sum = (
  values: readonly number[]
) => values.reduce((total, value) => total + value, 0);

assert.equal(
  sum(result.careers.map(m => m.totals.games)),
  result.gamesAnalyzed * 2
);

assert.equal(
  sum(result.careers.map(m => m.totals.wins)),
  result.gamesAnalyzed
);

assert.equal(
  sum(result.careers.map(m => m.totals.losses)),
  result.gamesAnalyzed
);

assert.equal(
  sum(result.careers.map(m => m.championships)),
  6
);

assert.equal(
  sum(result.careers.map(m => m.runnerUpFinishes)),
  6
);

assert.equal(
  sum(result.careers.map(
    m => m.championshipAppearances
  )),
  12
);

assert.equal(
  sum(result.careers.map(
    m => m.playoffAppearances
  )),
  48
);

assert.equal(
  sum(result.careers.map(
    m => m.championship.games
  )),
  84
);

assert.equal(
  sum(result.careers.map(
    m => m.placement.games
  )),
  60
);

assert.equal(
  sum(result.careers.map(
    m => m.totals.pointsFor
  )),
  sum(result.careers.map(
    m => m.totals.pointsAgainst
  ))
);

for (const manager of result.careers) {
  assert.equal(
    manager.totals.games,
    manager.totals.wins +
      manager.totals.losses +
      manager.totals.ties
  );

  assert.equal(
    manager.totals.games,
    manager.regular.games +
      manager.championship.games +
      manager.placement.games
  );

  assert.ok(
    manager.longestWinningStreak <=
      manager.totals.wins
  );

  assert.ok(
    manager.longestLosingStreak <=
      manager.totals.losses
  );

  assert.notEqual(
    manager.bestSeason?.season,
    2026
  );
}

assert.equal(
  sum(result.rivalries.map(
    rivalry => rivalry.recordA.games
  )),
  result.gamesAnalyzed
);

for (const rivalry of result.rivalries) {
  assert.equal(
    rivalry.recordA.wins,
    rivalry.recordB.losses
  );

  assert.equal(
    rivalry.recordA.losses,
    rivalry.recordB.wins
  );

  assert.equal(
    rivalry.recordA.ties,
    rivalry.recordB.ties
  );

  assert.equal(
    rivalry.recordA.pointsFor,
    rivalry.recordB.pointsAgainst
  );
}

const activeIds = new Set(
  result.activeManagerCareers.map(
    manager => manager.managerId
  )
);

assert.ok(
  result.activeManagerRivalries.every(
    rivalry =>
      activeIds.has(rivalry.managerA) &&
      activeIds.has(rivalry.managerB)
  )
);

console.log(
  "PASS: Seven-season career aggregation"
);

console.log(
  "PASS: Championship and placement separation"
);

console.log(
  "PASS: Former manager and rivalry separation"
);

function modifyFirstGame(
  transform: (game: CareerGame) => CareerGame
) {
  return seasons.map((season, index) =>
    index !== 0
      ? season
      : {
          ...season,
          games: season.games.map(
            (game, gameIndex) =>
              gameIndex === 0
                ? transform(game)
                : game
          ),
        }
  );
}

const tied = calculate(
  modifyFirstGame(game => ({
    ...game,
    pointsA: 150,
    pointsB: 150,
    winnerTeamKey: null,
  }))
);

assert.equal(tied.verified, true);

assert.equal(
  sum(tied.careers.map(m => m.totals.ties)),
  2
);

const tiedAwards = calculate(
  seasons.map((season, index) =>
    index !== 0
      ? season
      : {
          ...season,
          games: season.games.map(game =>
            game.week === 1
              ? {
                  ...game,
                  pointsA: 100,
                  pointsB: 100,
                  winnerTeamKey: null,
                }
              : game
          ),
        }
  )
);

assert.equal(tiedAwards.verified, true);

assert.equal(
  sum(tiedAwards.careers.map(m => m.totals.ties)),
  10
);

console.log(
  "PASS: Tied results and shared award fixtures"
);

function assertBlocked(
  entries: readonly CareerSeason[]
) {
  const invalid = calculate(entries);

  assert.equal(invalid.verified, false);
  assert.equal(invalid.careers.length, 0);
  assert.equal(invalid.gamesAnalyzed, 0);
  assert.ok(invalid.issues.length > 0);
}

assertBlocked(seasons.slice(1));

assertBlocked([
  ...seasons,
  seasons[0],
]);

assertBlocked(
  modifyFirstGame(game => ({
    ...game,
    completed: false,
  }))
);

assertBlocked(
  modifyFirstGame(game => ({
    ...game,
    pointsA: NaN,
  }))
);

assertBlocked(
  modifyFirstGame(game => ({
    ...game,
    teamA: "unknown-team",
  }))
);

assertBlocked(
  modifyFirstGame(game => ({
    ...game,
    winnerTeamKey: game.teamB,
  }))
);

assertBlocked(
  seasons.map((season, index) =>
    index !== 0
      ? season
      : {
          ...season,
          games: season.games.slice(1),
        }
  )
);

assertBlocked(
  seasons.map((season, index) =>
    index !== 0
      ? season
      : {
          ...season,
          games: [
            ...season.games,
            season.games[0],
          ],
        }
  )
);

assertBlocked(
  seasons.map((season, index) =>
    index !== 0
      ? season
      : {
          ...season,
          games: season.games.map(game =>
            game.week ===
              season.regularSeasonEndWeek + 3 &&
            game.phase === "championship"
              ? {
                  ...game,
                  phase: "placement" as const,
                }
              : game
          ),
        }
  )
);

const invalidIdentities =
  calculateFictionalCareerStatistics({
    source: "fictional-fixture",
    identities: unresolved,
    seasons,
  });

assert.equal(invalidIdentities.verified, false);
assert.equal(invalidIdentities.careers.length, 0);

console.log(
  "PASS: Incomplete and invalid evidence rejected"
);

for (const output of [
  result,
  tied,
  tiedAwards,
  invalidIdentities,
]) {
  assert.equal(
    output.actualHistoricalStatisticsVerified,
    false
  );

  assert.equal(output.liveRetrievalEnabled, false);
  assert.equal(output.historicalRetentionEnabled, false);
  assert.equal(output.publicationEnabled, false);
  assert.equal(output.yahooRequests, 0);
  assert.equal(output.databaseWrites, 0);
}

console.log(
  "PASS: Production restrictions preserved"
);

console.log(
  "ALL HISTORICAL CAREER STATISTICS TESTS PASSED"
);