import assert from "node:assert/strict";

import {
  calculateSeasonAwardStatistics,
  SEASON_AWARD_STATISTICS_POLICY,
} from "../lib/season-award-statistics";

import {
  calculateSeasonAwards,
  ANNUAL_TROPHY_POLICY,
  type SeasonAwardsInput,
} from "../lib/season-awards";

import {
  getAwardEvidenceRequirements,
  reviewSeasonAward,
} from "../lib/season-award-review";

import {
  type HistoricalGame,
} from "../lib/lifetime-records";

import {
  type CompletedSeason,
} from "../lib/championship-history";

let passed = 0;

function check(
  condition: boolean,
  description: string
) {
  assert.ok(condition, description);

  passed++;

  console.log(`PASS: ${description}`);
}

function id(number: number) {
  return `fixture-manager-${number}`;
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

  const finalSeason:
    CompletedSeason = {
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
    };

  return {
    season: 2026,

    games,

    finalSeason,

    historicalCoverageVerified: true,

    regularSeasonEndWeek: 14,

    startWeek: 1,

    managerNames:
      Object.fromEntries(
        Array.from(
          { length: 10 },
          (_, index) => [
            id(index + 1),

            `Fictional Manager ${index + 1}`,
          ]
        )
      ),
  };
}

function main() {
  const fixture =
    createFixture();

  const result =
    calculateSeasonAwardStatistics(
      fixture
    );

  check(
    result.verified,
    "Complete fictional season accepted"
  );

  check(
    result.status === "calculated",
    "Completed season statistics calculated"
  );

  check(
    result.managers.length === 10,
    "All ten season participants included"
  );

  check(
    result.totalMatchups === 77,
    "Total season matchup count correct"
  );

  check(
    result.regularSeasonMatchups === 70,
    "Regular-season matchup count correct"
  );

  check(
    result.playoffMatchups === 7,
    "Championship-playoff matchup count correct"
  );

  check(
    result.weekly.length === 17,
    "All seventeen official weeks represented"
  );

  check(
    result.awards.length === 14,
    "Fourteen annual awards available"
  );

  check(
    result.awards.filter(
      award =>
        award.status === "calculated"
    ).length === 7,
    "Seven automatic awards calculated"
  );

  check(
    result.awards.filter(
      award =>
        award.status === "awaiting-review"
    ).length === 7,
    "Seven review awards remain pending"
  );

  const champion =
    result.managers.find(
      manager =>
        manager.managerId === id(1)
    )!;

  check(
    champion.championshipWinner,
    "Official champion identified"
  );

  check(
    champion.finalRank === 1,
    "Champion final rank correct"
  );

  check(
    champion.regularSeason.games === 14 &&
    champion.regularSeason.wins === 14,
    "Champion regular-season record correct"
  );

  check(
    champion.playoffs.games === 3 &&
    champion.playoffs.wins === 3,
    "Champion playoff record correct"
  );

  check(
    champion.combined.games === 17 &&
    champion.combined.wins === 17,
    "Champion combined record correct"
  );

  check(
    champion.regularSeason.pointsFor === 2100,
    "Regular-season points correct"
  );

  check(
    champion.playoffs.pointsFor === 485,
    "Playoff points correct"
  );

  check(
    champion.combined.pointsFor === 2585,
    "Combined season points correct"
  );

  check(
    champion.regularSeason.pointsPerGame === 150,
    "Regular-season scoring average correct"
  );

  check(
    champion.combined.pointsPerGame === 152.06,
    "Combined scoring average rounded correctly"
  );

  check(
    champion.combined.highestScore === 170,
    "Highest score calculated correctly"
  );

  check(
    champion.combined.lowestScore === 150,
    "Lowest score calculated correctly"
  );

  check(
    champion.combined.longestWinningStreak === 17,
    "Combined winning streak calculated correctly"
  );

  check(
    champion.regularSeason.longestWinningStreak === 14,
    "Regular-season streak isolated"
  );

  check(
    champion.weeklyGoatAwards === 17,
    "Weekly highest-score honors calculated"
  );

  check(
    champion.regularSeasonGoatAwards === 14 &&
    champion.playoffGoatAwards === 3,
    "Weekly honors separated by season phase"
  );

  const lastPlace =
    result.managers.find(
      manager =>
        manager.managerId === id(10)
    )!;

  check(
    lastPlace.finalRank === 10,
    "Official last-place finisher retained"
  );

  check(
    lastPlace.regularSeason.losses === 14,
    "Last-place regular-season losses correct"
  );

  check(
    lastPlace.combined.longestLosingStreak === 14,
    "Losing streak calculated correctly"
  );

  check(
    lastPlace.weeklyBumAwards === 14,
    "Weekly lowest-score honors calculated"
  );

  check(
    !lastPlace.playoffParticipant &&
    lastPlace.playoffs.games === 0,
    "Non-playoff participant correctly identified"
  );

  check(
    lastPlace.playoffs.pointsPerGame === null &&
    lastPlace.playoffs.winPercentage === null &&
    lastPlace.playoffs.highestScore === null,
    "Missing playoff appearances not treated as zero scores"
  );

  check(
    result.managers.filter(
      manager =>
        manager.playoffParticipant
    ).length === 8,
    "Eight championship playoff participants identified"
  );

  const runnerUp =
    result.managers.find(
      manager =>
        manager.managerId === id(2)
    )!;

  check(
    runnerUp.playoffs.wins === 2 &&
    runnerUp.playoffs.losses === 1,
    "Runner-up playoff record correct"
  );

  check(
    result.weekly.find(
      week => week.week === 17
    )?.goatManagerIds[0] === id(1),
    "Championship-week highest scorer correct"
  );

  const totalPointsFor =
    result.managers.reduce(
      (sum, manager) =>
        sum + manager.combined.pointsFor,
      0
    );

  const totalPointsAgainst =
    result.managers.reduce(
      (sum, manager) =>
        sum + manager.combined.pointsAgainst,
      0
    );

  check(
    totalPointsFor === totalPointsAgainst,
    "League scoring totals reconcile"
  );

  const reversed =
    calculateSeasonAwardStatistics({
      ...fixture,

      games:
        [...fixture.games].reverse(),
    });

  check(
    JSON.stringify(reversed.managers) ===
      JSON.stringify(result.managers),
    "Statistics independent of matchup input order"
  );

  check(
    JSON.stringify(reversed.weekly) ===
      JSON.stringify(result.weekly),
    "Weekly honors independent of matchup input order"
  );

  const tiedGames =
    fixture.games.map(row =>
      row.week === 1 &&
      row.a.managerId === id(2)
        ? {
            ...row,

            a: {
              ...row.a,

              points: 150,
            },
          }
        : row
    );

  const shared =
    calculateSeasonAwardStatistics({
      ...fixture,

      games: tiedGames,
    });

  check(
    shared.verified &&
    shared.weekly[0]
      .goatManagerIds.length === 2,
    "Equal weekly high scores receive shared honors"
  );

  const actualTieGames =
    fixture.games.map(row =>
      row.week === 1 &&
      row.a.managerId === id(1)
        ? {
            ...row,

            b: {
              ...row.b,

              points: row.a.points,
            },

            winnerManagerId: null,
          }
        : row
    );

  const actualTie =
    calculateSeasonAwardStatistics({
      ...fixture,

      games: actualTieGames,
    });

  const tiedManager =
    actualTie.managers.find(
      manager =>
        manager.managerId === id(1)
    );

  check(
    actualTie.verified &&
    tiedManager?.regularSeason.ties === 1 &&
    tiedManager.regularSeason.wins === 13,
    "Official regular-season tie counted correctly"
  );

  check(
    tiedManager?.regularSeason.winPercentage === 96.43,
    "Tie-adjusted winning percentage correct"
  );

  const zeroScore =
    calculateSeasonAwardStatistics({
      ...fixture,

      games:
        fixture.games.map(row =>
          row.week === 1 &&
          row.b.managerId === id(10)
            ? {
                ...row,

                b: {
                  ...row.b,

                  points: 0,
                },
              }
            : row
        ),
    });

  check(
    zeroScore.verified &&
    zeroScore.managers.find(
      manager =>
        manager.managerId === id(10)
    )?.combined.lowestScore === 0,
    "Legitimate zero score preserved"
  );

  const incomplete =
    calculateSeasonAwardStatistics({
      ...fixture,

      finalSeason: {
        ...fixture.finalSeason!,

        finished: false,
      },
    });

  check(
    !incomplete.verified &&
    incomplete.status === "blocked" &&
    incomplete.managers.length === 0,
    "Incomplete season cannot finalize statistics"
  );

  const unverified =
    calculateSeasonAwardStatistics({
      ...fixture,

      historicalCoverageVerified: false,
    });

  check(
    !unverified.verified &&
    unverified.weekly.length === 0,
    "Unverified historical coverage blocked"
  );

  const missing =
    calculateSeasonAwardStatistics({
      ...fixture,

      games:
        fixture.games.slice(0, -1),
    });

  check(
    !missing.verified,
    "Missing championship matchup blocked"
  );

  const duplicate =
    calculateSeasonAwardStatistics({
      ...fixture,

      games: [
        ...fixture.games,

        fixture.games[0],
      ],
    });

  check(
    !duplicate.verified,
    "Duplicate matchup blocked"
  );

  const invalidWinner =
    calculateSeasonAwardStatistics({
      ...fixture,

      games:
        fixture.games.map(
          (row, index) =>
            index === 0
              ? {
                  ...row,

                  winnerManagerId:
                    "unknown-manager",
                }
              : row
        ),
    });

  check(
    !invalidWinner.verified,
    "Unknown official winner blocked"
  );

  const missingWinner =
    calculateSeasonAwardStatistics({
      ...fixture,

      games:
        fixture.games.map(
          (row, index) =>
            index === 0
              ? {
                  ...row,

                  winnerManagerId:
                    undefined,
                }
              : row
        ),
    });

  check(
    !missingWinner.verified,
    "Missing official result blocked"
  );

  const wrongSeason =
    calculateSeasonAwardStatistics({
      ...fixture,

      finalSeason: {
        ...fixture.finalSeason!,

        season: 2025,
      },
    });

  check(
    !wrongSeason.verified,
    "Cross-season final standings blocked"
  );

  const badScore =
    calculateSeasonAwardStatistics({
      ...fixture,

      games:
        fixture.games.map(
          (row, index) =>
            index === 0
              ? {
                  ...row,

                  a: {
                    ...row.a,

                    points: NaN,
                  },
                }
              : row
        ),
    });

  check(
    !badScore.verified,
    "Non-finite score blocked"
  );

  const goat =
    result.awards.find(
      award => award.id === "goat-of-year"
    )!;

  const bum =
    result.awards.find(
      award => award.id === "bum-of-year"
    )!;

  check(
    goat.method === "automatic" &&
    goat.status === "calculated",
    "GOAT of the Year automatically calculated"
  );

  check(
    bum.method === "automatic" &&
    bum.status === "calculated",
    "BUM of the Year automatically calculated"
  );

  check(
    goat.recipients.length === 1 &&
    goat.recipients[0].managerId === id(1) &&
    goat.recipients[0].value === 14,
    "GOAT of the Year awarded by weekly trophy count"
  );

  check(
    bum.recipients.length === 1 &&
    bum.recipients[0].managerId === id(10) &&
    bum.recipients[0].value === 14,
    "BUM of the Year awarded by weekly trophy count"
  );

  check(
    goat.recipients[0].unit === "trophies" &&
    bum.recipients[0].unit === "trophies",
    "Annual trophy awards display trophy counts"
  );

  check(
    !goat.recipients[0].playerName &&
    !bum.recipients[0].playerName,
    "GOAT and BUM are team awards"
  );

  check(
    goat.recipients[0].value ===
      champion.regularSeasonGoatAwards,
    "Annual GOAT reconciles with regular-season statistics"
  );

  check(
    bum.recipients[0].value ===
      lastPlace.regularSeasonBumAwards,
    "Annual BUM reconciles with regular-season statistics"
  );

  check(
    goat.recipients[0].value !==
      champion.weeklyGoatAwards,
    "Playoff trophies excluded from annual count"
  );

  const sharedAnnual =
    calculateSeasonAwards({
      ...fixture,

      games:
        fixture.games.map(row => {
          if (row.isPlayoffs) {
            return row;
          }

          if (
            row.a.managerId === id(2)
          ) {
            return {
              ...row,

              a: {
                ...row.a,

                points: 150,
              },

              b: {
                ...row.b,

                points: 80,
              },
            };
          }

          return row;
        }),
    });

  const sharedGoat =
    sharedAnnual.awards.find(
      award => award.id === "goat-of-year"
    )!;

  const sharedBum =
    sharedAnnual.awards.find(
      award => award.id === "bum-of-year"
    )!;

  check(
    sharedAnnual.verified,
    "Shared annual trophy fixture accepted"
  );

  check(
    sharedGoat.recipients.length === 2 &&
    sharedGoat.recipients.every(
      recipient => recipient.value === 14
    ),
    "Tied annual GOAT leaders receive shared awards"
  );

  check(
    sharedBum.recipients.length === 2 &&
    sharedBum.recipients.every(
      recipient => recipient.value === 14
    ),
    "Tied annual BUM leaders receive shared awards"
  );

  check(
    sharedGoat.recipients.some(
      recipient =>
        recipient.managerId === id(1)
    ) &&
    sharedGoat.recipients.some(
      recipient =>
        recipient.managerId === id(2)
    ),
    "Correct GOAT co-winners identified"
  );

  check(
    sharedBum.recipients.some(
      recipient =>
        recipient.managerId === id(9)
    ) &&
    sharedBum.recipients.some(
      recipient =>
        recipient.managerId === id(10)
    ),
    "Correct BUM co-winners identified"
  );

  const differentBum =
    calculateSeasonAwards({
      ...fixture,

      games:
        fixture.games.map(row => {
          if (row.isPlayoffs) {
            return row;
          }

          if (
            row.week <= 8 &&
            row.b.managerId === id(9)
          ) {
            return {
              ...row,

              b: {
                ...row.b,

                points: 70,
              },
            };
          }

          return row;
        }),
    });

  check(
    differentBum.verified &&
    differentBum.awards.find(
      award => award.id === "bum-of-year"
    )?.recipients[0].managerId === id(9),
    "BUM of the Year determined by trophies, not final rank"
  );

  check(
    differentBum.awards.find(
      award => award.id === "bum-of-year"
    )?.recipients[0].value === 8,
    "Most weekly BUM trophies correctly counted"
  );

  const differentGoat =
    calculateSeasonAwards({
      ...fixture,

      games:
        fixture.games.map(row => {
          if (
            !row.isPlayoffs &&
            row.week <= 8 &&
            row.a.managerId === id(2)
          ) {
            return {
              ...row,

              a: {
                ...row.a,

                points: 151,
              },
            };
          }

          return row;
        }),
    });

  check(
    differentGoat.verified &&
    differentGoat.awards.find(
      award => award.id === "goat-of-year"
    )?.recipients[0].managerId === id(2),
    "GOAT of the Year determined by trophies, not championship"
  );

  check(
    differentGoat.awards.find(
      award => award.id === "goat-of-year"
    )?.recipients[0].value === 8,
    "Most weekly GOAT trophies correctly counted"
  );

  for (
    const awardId of [
      "goat-of-year",
      "bum-of-year",
    ] as const
  ) {
    check(
      getAwardEvidenceRequirements(
        awardId
      ).length === 0,
      `${awardId} requires no subjective evidence review`
    );

    const override =
      reviewSeasonAward({
        season: fixture.season,

        awardId,

        awards: result.awards,

        finalSeason:
          fixture.finalSeason!,

        selections: [{
          managerId: id(5),

          explanation:
            "Attempt to override an automatic trophy award.",

          evidenceReferences: [
            "fictional-evidence",
          ],
        }],

        evidenceVerified: true,

        commissionerApproved: true,
      });

    check(
      !override.approved,
      `${awardId} cannot be manually overridden`
    );

    const forgedReview =
      reviewSeasonAward({
        season: fixture.season,

        awardId,

        awards:
          result.awards.map(
            award =>
              award.id === awardId
                ? {
                    ...award,

                    method: "review",

                    status: "awaiting-review",
                  }
                : award
          ),

        finalSeason:
          fixture.finalSeason!,

        selections: [{
          managerId: id(5),

          explanation:
            "Attempt to bypass the automatic award definition.",

          evidenceReferences: [
            "fictional-evidence",
          ],
        }],

        evidenceVerified: true,

        commissionerApproved: true,
      });

    check(
      !forgedReview.approved,
      `${awardId} protected against altered review metadata`
    );
  }

  check(
    ANNUAL_TROPHY_POLICY.annualRegularSeasonOnly &&
    ANNUAL_TROPHY_POLICY.sharedWeeklyTrophies &&
    ANNUAL_TROPHY_POLICY.sharedAnnualAwards,
    "Annual trophy policy consistent"
  );

  check(
    !ANNUAL_TROPHY_POLICY
      .matchupOutcomeAffectsTrophies,
    "Matchup outcomes do not determine trophies"
  );

  check(
    incomplete.awards
      .filter(
        award =>
          award.id === "goat-of-year" ||
          award.id === "bum-of-year"
      )
      .every(
        award =>
          award.recipients.length === 0
      ),
    "Incomplete seasons cannot award annual trophies"
  );

  check(
    result.readyForPublication === false &&
    SEASON_AWARD_STATISTICS_POLICY
      .automaticPublicationEnabled === false,
    "Automatic publication remains disabled"
  );

  check(
    result.yahooRequests === 0 &&
    result.aiRequests === 0 &&
    result.databaseWrites === 0 &&
    result.emailsSent === 0,
    "Calculation performs no external operations"
  );

  console.log(
    `SUCCESS: ${passed} annual award statistics tests passed.`
  );
}

main();