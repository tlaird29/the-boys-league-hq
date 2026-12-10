
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  type SeasonRecordRow,
  rankAt,
  rankSeasonRecords,
  seasonRankingValue,
  formatRecordNumber,
  formatWinPercentage,
} from "../lib/record-book-ranking";

let passed = 0;

function test(name: string, run: () => void) {
  run();
  passed++;
  console.log(`PASS: ${name}`);
}

// Synthetic test fixtures only.
// Never published as actual league statistics.

const seasons: SeasonRecordRow[] = [
  {
    managerName: "Fixture A",
    season: 2020,
    wins: 12,
    losses: 4,
    ties: 0,
    winPercentage: 75,
    pointsFor: 2400,
    pointsPerGame: 150,
  },
  {
    managerName: "Fixture B",
    season: 2021,
    wins: 11,
    losses: 2,
    ties: 0,
    winPercentage: 84.62,
    pointsFor: 2080,
    pointsPerGame: 160,
  },
  {
    managerName: "Fixture C",
    season: 2022,
    wins: 12,
    losses: 4,
    ties: 0,
    winPercentage: 75,
    pointsFor: 2240,
    pointsPerGame: 140,
  },
];

test("Most wins ranks cumulative victories", () => {
  const ranked = rankSeasonRecords(
    seasons,
    "wins"
  );

  assert.equal(ranked[0].managerName, "Fixture A");
  assert.equal(ranked[1].managerName, "Fixture C");
  assert.equal(ranked[2].managerName, "Fixture B");
});

test("Winning percentage accounts for season length", () => {
  const ranked = rankSeasonRecords(
    seasons,
    "winPercentage"
  );

  assert.equal(ranked[0].managerName, "Fixture B");
});

test("Total points ranks cumulative scoring", () => {
  const ranked = rankSeasonRecords(
    seasons,
    "pointsFor"
  );

  assert.equal(ranked[0].managerName, "Fixture A");
});

test("Points per game ranks scoring efficiency", () => {
  const ranked = rankSeasonRecords(
    seasons,
    "pointsPerGame"
  );

  assert.equal(ranked[0].managerName, "Fixture B");
});

test("Tied records share the same rank", () => {
  const values = [12, 12, 11, 10, 10];

  assert.deepEqual(
    values.map((_, index) => rankAt(values, index)),
    [1, 1, 3, 4, 4]
  );
});

test("Tied scoring records share rank", () => {
  const values = [150.25, 150.25, 149.99];

  assert.equal(rankAt(values, 0), 1);
  assert.equal(rankAt(values, 1), 1);
  assert.equal(rankAt(values, 2), 3);
});

test("Missing averages are excluded", () => {
  const ranked = rankSeasonRecords(
    [
      ...seasons,
      {
        ...seasons[0],
        managerName: "Missing average",
        pointsPerGame: null,
      },
    ],
    "pointsPerGame"
  );

  assert.equal(ranked.length, 3);
});

test("Nonfinite statistics are excluded", () => {
  const ranked = rankSeasonRecords(
    [
      ...seasons,
      {
        ...seasons[0],
        managerName: "Invalid score",
        pointsFor: Infinity,
      },
      {
        ...seasons[0],
        managerName: "Invalid number",
        pointsFor: NaN,
      },
    ],
    "pointsFor"
  );

  assert.equal(ranked.length, 3);
});

test("Zero is not treated as missing", () => {
  const ranked = rankSeasonRecords(
    [
      {
        ...seasons[0],
        wins: 0,
        winPercentage: 0,
      },
    ],
    "wins"
  );

  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].wins, 0);
});

test("Ranking does not mutate source records", () => {
  const before = JSON.stringify(seasons);

  rankSeasonRecords(seasons, "pointsPerGame");

  assert.equal(JSON.stringify(seasons), before);
});

test("Leaderboard limits are enforced", () => {
  const rows = Array.from(
    { length: 40 },
    (_, index) => ({
      ...seasons[0],
      managerName: `Fixture ${index}`,
      pointsFor: 1000 + index,
    })
  );

  const ranked = rankSeasonRecords(
    rows,
    "pointsFor"
  );

  assert.equal(ranked.length, 25);
  assert.equal(ranked[0].pointsFor, 1039);
});

test("Custom leaderboard limit works", () => {
  assert.equal(
    rankSeasonRecords(seasons, "wins", 2).length,
    2
  );
});

test("Empty historical data remains empty", () => {
  assert.deepEqual(
    rankSeasonRecords([], "wins"),
    []
  );
});

test("Ranking values match selected metrics", () => {
  assert.equal(
    seasonRankingValue(seasons[0], "wins"),
    12
  );

  assert.equal(
    seasonRankingValue(seasons[0], "pointsFor"),
    2400
  );
});

test("Missing statistics display as unavailable", () => {
  assert.equal(formatRecordNumber(null), "—");
  assert.equal(formatRecordNumber(undefined), "—");
  assert.equal(formatRecordNumber(NaN), "—");
  assert.equal(formatRecordNumber(Infinity), "—");
});

test("Scoring precision is preserved", () => {
  assert.equal(
    formatRecordNumber(2400.25, 2),
    "2,400.25"
  );

  assert.equal(
    formatRecordNumber(150, 2),
    "150.00"
  );

  assert.equal(
    formatWinPercentage(84.62),
    "84.62%"
  );

  assert.equal(
    formatWinPercentage(null),
    "—"
  );
});

const categories = readFileSync(
  "app/components/league-record-categories.tsx",
  "utf8"
);

const seasonTable = readFileSync(
  "app/components/season-record-table.tsx",
  "utf8"
);

const page = readFileSync(
  "app/records/page.tsx",
  "utf8"
);

test("Duplicate defeat leaderboard is removed", () => {
  assert.ok(categories.includes("BIGGEST BLOWOUTS"));

  assert.ok(
    !categories.includes("BIGGEST DEFEATS")
  );

  assert.ok(
    !categories.includes("selected?.biggestDefeats")
  );

  assert.ok(categories.includes("row.winnerName"));
  assert.ok(categories.includes("row.loserName"));
  assert.ok(categories.includes("row.winnerPoints"));
  assert.ok(categories.includes("row.loserPoints"));
});

test("Distinct weekly records remain available", () => {
  for (const title of [
    "HIGHEST WEEKLY SCORES",
    "LOWEST WEEKLY SCORES",
    "CLOSEST GAMES",
  ]) {
    assert.ok(categories.includes(title));
  }
});

test("Season rankings are consolidated", () => {
  assert.ok(
    categories.includes("BEST SINGLE-SEASON RECORDS")
  );

  assert.ok(
    categories.includes("HIGHEST SCORING SEASONS")
  );

  assert.ok(
    !categories.includes("BEST SEASON SCORING AVERAGES")
  );

  assert.ok(
    !categories.includes("BEST SEASON WIN PERCENTAGES")
  );

  assert.ok(
    categories.includes("mostWinsInCompletedSeason")
  );

  assert.ok(
    categories.includes("bestCompletedSeasonWinPercentage")
  );

  assert.ok(
    categories.includes("mostPointsInCompletedSeason")
  );

  assert.ok(
    categories.includes("bestCompletedSeasonScoringAverage")
  );
});

test("Season ranking controls are retained", () => {
  for (const label of [
    "Most Wins",
    "Win Percentage",
    "Total Points",
    "Points Per Game",
  ]) {
    assert.ok(seasonTable.includes(label));
  }

  assert.ok(
    seasonTable.includes("rankSeasonRecords")
  );

  assert.ok(
    seasonTable.includes("Completed seasons only")
  );
});

test("All game category filters remain available", () => {
  for (const category of [
    "allTime",
    "regularSeason",
    "playoffs",
  ]) {
    assert.ok(categories.includes(category));
  }

  assert.ok(
    categories.includes("records?.records[category]")
  );
});

test("Historical publication safeguards remain intact", () => {
  assert.ok(
    page.includes("getPublishableLeagueRecords")
  );

  assert.ok(
    categories.includes(
      "Awaiting verified historical results."
    )
  );

  assert.ok(
    page.includes("Consolation games")
  );

  assert.ok(
    page.includes("active managers only")
  );
});

test("Existing Record Book features remain available", () => {
  for (const component of [
    "RecordBookOverview",
    "LeagueRecordCategories",
    "ManagerCareerTable",
    "PlayerLeaderboards",
    "HistoricalDataStatus",
  ]) {
    assert.ok(page.includes(component));
  }
});

console.log("");
console.log(
  `SUCCESS: ${passed} Record Book regression tests passed.`
);
