
import assert from "node:assert/strict";

import {
  createHistoricalIngestionLoader,
  type HistoricalIngestionOptions,
} from "../lib/historical-ingestion-loader";

import {
  getAuthorizedYahooSeason,
} from "../lib/yahoo-authorized-leagues";

async function main() {

  let collectorCalls = 0;

  const options: HistoricalIngestionOptions = {
    permissions: {
      personalRetrieval: false,
      historicalRetention: false,
      automaticImport: false,
    },

    identities: {
      verifiedLeagueIdentities: [],
      verifiedManagerIdentities: [],
      confirmedTeamAssignments: [],
    },

    collectSeason: async () => {
      collectorCalls++;

      throw new Error(
        "Unexpected collection callback."
      );
    },
  };

  const blocked =
    createHistoricalIngestionLoader(options);

  await assert.rejects(
    () => blocked(2026),
    /Historical ingestion is not authorized/
  );

  assert.equal(collectorCalls, 0);

  console.log(
    "PASS: Unauthorized ingestion blocked"
  );

  const authorized = {
    personalRetrieval: true,
    historicalRetention: true,
    automaticImport: true,
  };

  for (
    const permission of [
      "personalRetrieval",
      "historicalRetention",
      "automaticImport",
    ] as const
  ) {
    const loader =
      createHistoricalIngestionLoader({
        ...options,

        permissions: {
          ...authorized,
          [permission]: false,
        },
      });

    await assert.rejects(
      () => loader(2026),
      /Historical ingestion is not authorized/
    );

    assert.equal(collectorCalls, 0);

    console.log(
      `PASS: Missing ${permission} rejected`
    );
  }

  const loader =
    createHistoricalIngestionLoader({
      ...options,
      permissions: authorized,
    });

  for (
    const invalid of [
      2019,
      2026.5,
      NaN,
      Infinity,
    ]
  ) {
    await assert.rejects(
      () => loader(invalid),
      /Invalid historical ingestion range/
    );
  }

  assert.equal(collectorCalls, 0);

  console.log(
    "PASS: Invalid season targets rejected"
  );

  await assert.rejects(
    () => loader(2027),
    /Target season is not in the authorized directory/
  );

  assert.equal(collectorCalls, 0);

  console.log(
    "PASS: Unapproved future season rejected"
  );

  await assert.rejects(
    () => loader(2026),
    /Verified historical identities are required/
  );

  assert.equal(collectorCalls, 0);

  console.log(
    "PASS: Missing identity evidence rejected"
  );

  const keys = new Set<string>();

  for (
    let season = 2020;
    season <= 2026;
    season++
  ) {
    const league =
      getAuthorizedYahooSeason(season);

    assert.ok(league);

    assert.equal(
      league.season,
      season
    );

    assert.ok(
      !keys.has(league.leagueKey)
    );

    keys.add(league.leagueKey);

    assert.equal(
      league.maximumWeek,
      season === 2020 ? 17 : 18
    );
  }

  assert.equal(keys.size, 7);

  console.log(
    "PASS: Seven unique historical directory entries"
  );

  assert.equal(collectorCalls, 0);

  console.log(
    "HISTORICAL INGESTION LOADER TESTS PASSED"
  );

  console.log("Collection callbacks: 0");
  console.log("Yahoo requests: 0");
  console.log("Database writes: 0");
  console.log("Emails sent: 0");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
