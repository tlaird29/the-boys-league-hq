
import assert from "node:assert/strict";

import {
  createHistoricalSeasonCollector,
  type HistoricalCollectionOptions,
} from "../lib/historical-season-collector";

import {
  getAuthorizedYahooSeason,
} from "../lib/yahoo-authorized-leagues";

async function main() {

  const directory =
    getAuthorizedYahooSeason(2020);

  assert.ok(directory);

  const input = {
    season: directory.season,
    leagueKey: directory.leagueKey,
    maximumWeek: directory.maximumWeek,
  };

  const paths: string[] = [];

  const base =
    `league/${directory.leagueKey}`;

  const permissions = {
    personalRetrieval: true,
    historicalRetention: true,
    automaticImport: true,
  };

  const options: HistoricalCollectionOptions = {
    permissions,

    maximumRequests: 30,

    verifiedCutoffs: {
      2020: 17,
    },

    request: async path => {

      paths.push(path);

      if (path === base) {
        return {
          fantasy_content: {
            league: [
              {
                league_key:
                  directory.leagueKey,

                name:
                  "Synthetic Test League",

                season: "2020",

                num_teams: "10",

                start_week: "1",

                end_week: "17",

                is_finished: "1",
              },
            ],
          },
        };
      }

      return {
        synthetic: true,
        path,
      };
    },
  };

  for (
    const permission of [
      "personalRetrieval",
      "historicalRetention",
      "automaticImport",
    ] as const
  ) {
    const blocked =
      createHistoricalSeasonCollector({
        ...options,

        permissions: {
          ...permissions,
          [permission]: false,
        },
      });

    await assert.rejects(
      () => blocked(input),
      /Historical collection is not authorized/
    );

    assert.equal(paths.length, 0);
  }

  console.log(
    "PASS: Authorization safeguards"
  );

  const collector =
    createHistoricalSeasonCollector(
      options
    );

  await assert.rejects(
    () => collector({
      ...input,
      leagueKey: "0.l.0",
    }),
    /directory mismatch/
  );

  assert.equal(paths.length, 0);

  console.log(
    "PASS: Unauthorized league rejected"
  );

  const noCutoff =
    createHistoricalSeasonCollector({
      ...options,
      verifiedCutoffs: {},
    });

  await assert.rejects(
    () => noCutoff(input),
    /Verified historical cutoff is required/
  );

  assert.equal(paths.length, 0);

  console.log(
    "PASS: Missing cutoff rejected"
  );

  const lowBudget =
    createHistoricalSeasonCollector({
      ...options,
      maximumRequests: 20,
    });

  await assert.rejects(
    () => lowBudget(input),
    /Insufficient request budget/
  );

  assert.equal(paths.length, 0);

  console.log(
    "PASS: Insufficient budget rejected"
  );

  const result =
    await collector(input);

  assert.equal(
    result.league.season,
    2020
  );

  assert.equal(
    result.league.key,
    directory.leagueKey
  );

  assert.equal(
    result.throughWeek,
    17
  );

  assert.equal(
    result.scoreboardSources.length,
    17
  );

  assert.equal(
    result.scheduleSources.length,
    17
  );

  assert.equal(
    result.verifiedStandingsCutoff,
    17
  );

  assert.equal(
    paths.length,
    21
  );

  assert.equal(
    new Set(paths).size,
    21
  );

  assert.deepEqual(
    paths.slice(0, 4),
    [
      base,
      `${base}/settings`,
      `${base}/teams`,
      `${base}/standings`,
    ]
  );

  for (
    let week = 1;
    week <= 17;
    week++
  ) {
    assert.equal(
      paths[week + 3],
      `${base}/scoreboard;week=${week}`
    );

    assert.equal(
      result.scoreboardSources[week - 1].week,
      week
    );
  }

  console.log(
    "PASS: Complete synthetic season collection"
  );

  console.log(
    "PASS: Sequential weekly retrieval"
  );

  console.log(
    "PASS: Schedule payload reuse"
  );

  console.log(
    "PASS: No duplicate resource requests"
  );

  await assert.rejects(
    () => collector(input),
    /Insufficient request budget/
  );

  assert.equal(paths.length, 21);

  console.log(
    "PASS: Cumulative request budget enforced"
  );

  console.log(
    "HISTORICAL SEASON COLLECTOR TESTS PASSED"
  );

  console.log("Synthetic requests: 21");
  console.log("Live Yahoo requests: 0");
  console.log("Database writes: 0");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
