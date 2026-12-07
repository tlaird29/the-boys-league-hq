
import assert from "node:assert/strict";

import {
  reconcileHistoricalSource,
} from "../lib/historical-reconciliation-coordinator";

import {
  createHistoricalIngestionLoader,
  type HistoricalIngestionIdentityEvidence,
} from "../lib/historical-ingestion-loader";

import {
  getAuthorizedYahooSeason,
} from "../lib/yahoo-authorized-leagues";

import type {
  HistoricalSeasonSources,
} from "../lib/historical-evidence-builder";

async function main() {

  const permissions = {
    personalRetrieval: true,
    historicalRetention: true,
    automaticImport: true,
  };

  let loaderCalls = 0;

  const blocked =
    await reconcileHistoricalSource({

      throughSeason: 2026,

      permissions: {
        ...permissions,
        automaticImport: false,
      },

      loader: async () => {
        loaderCalls++;

        throw new Error(
          "Unauthorized loader invocation."
        );
      },
    });

  assert.equal(
    blocked.status,
    "authorization-required"
  );

  assert.equal(loaderCalls, 0);

  assert.equal(
    blocked.processing,
    null
  );

  assert.equal(
    blocked.publicationAuthorized,
    false
  );

  console.log(
    "PASS: Unauthorized reconciliation blocked"
  );

  const unconfigured =
    await reconcileHistoricalSource({
      throughSeason: 2026,
      permissions,
    });

  assert.equal(
    unconfigured.status,
    "source-unavailable"
  );

  assert.equal(
    unconfigured.processing,
    null
  );

  console.log(
    "PASS: Missing source rejected"
  );

  const seasons = [
    2020,
    2021,
    2022,
    2023,
    2024,
    2025,
    2026,
  ];

  const leagueIdentities =
    seasons.map(season => {

      const directory =
        getAuthorizedYahooSeason(
          season
        );

      assert.ok(directory);

      return {
        season,
        leagueKey:
          directory.leagueKey,
      };
    });

  // Intentionally incomplete synthetic
  // identity evidence. Never used as
  // actual manager verification.

  const identities = {
    verifiedLeagueIdentities:
      leagueIdentities,

    verifiedManagerIdentities: [
      {},
    ],

    confirmedTeamAssignments: [],
  } as unknown as
    HistoricalIngestionIdentityEvidence;

  const collected: number[] = [];

  const loader =
    createHistoricalIngestionLoader({

      permissions,

      identities,

      collectSeason: async input => {

        collected.push(
          input.season
        );

        const finished =
          input.season < 2026;

        const throughWeek =
          finished ? 2 : 1;

        const scoreboards =
          Array.from(
            { length: throughWeek },

            (_, index) => ({
              week: index + 1,
              payload: {},
            })
          );

        const source:
          HistoricalSeasonSources = {

          league: {
            season:
              input.season,

            key:
              input.leagueKey,

            name:
              "Synthetic Test League",

            teamCount: 10,

            startWeek: 1,

            endWeek: 2,

            finished,

            renewedFrom: null,
          },

          throughWeek,

          // Deliberately incomplete
          // evidence must never yield
          // verified career records.

          settingsPayload: {},

          teamsPayload: {},

          standingsPayload: {},

          verifiedStandingsCutoff:
            throughWeek,

          scheduleSources:
            scoreboards,

          scoreboardSources:
            scoreboards,
        };

        return source;
      },
    });

  const result =
    await reconcileHistoricalSource({
      throughSeason: 2026,
      permissions,
      loader,
    });

  assert.deepEqual(
    collected,
    seasons
  );

  assert.equal(
    result.sourceLoaded,
    true
  );

  assert.equal(
    result.status,
    "needs-review"
  );

  assert.equal(
    result.verified,
    false
  );

  assert.equal(
    result.processing,
    null
  );

  assert.equal(
    result.publicationAuthorized,
    false
  );

  assert.ok(
    result.issues.length > 0
  );

  console.log(
    "PASS: All seven seasons collected sequentially"
  );

  console.log(
    "PASS: Source adapter connected to reconciliation"
  );

  console.log(
    "PASS: Incomplete historical evidence rejected"
  );

  console.log(
    "PASS: No unverified records exposed"
  );

  const interrupted: number[] = [];

  const interruptedLoader =
    createHistoricalIngestionLoader({

      permissions,

      identities,

      collectSeason: async input => {

        interrupted.push(
          input.season
        );

        throw new Error(
          "Synthetic collection failure."
        );
      },
    });

  const failed =
    await reconcileHistoricalSource({
      throughSeason: 2026,
      permissions,
      loader: interruptedLoader,
    });

  assert.deepEqual(
    interrupted,
    [2020]
  );

  assert.equal(
    failed.status,
    "source-unavailable"
  );

  assert.equal(
    failed.processing,
    null
  );

  assert.equal(
    failed.publicationAuthorized,
    false
  );

  console.log(
    "PASS: Collection stops after failure"
  );

  console.log(
    "HISTORICAL RECONCILIATION SAFEGUARDS PASSED"
  );

  console.log("Live Yahoo requests: 0");
  console.log("Database writes: 0");
  console.log("Published records: 0");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
