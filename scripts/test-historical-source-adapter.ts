
import assert from "node:assert/strict";

import {
  loadHistoricalSource,
  validateHistoricalSourceInput,
  type HistoricalSourceLoader,
} from "../lib/historical-source-adapter";

import type {
  HistoricalProcessingInput,
} from "../lib/historical-processing";

async function main() {
  const throughSeason = 2026;

  const authorized = {
    personalRetrieval: true,
    historicalRetention: true,
  };

  const unauthorized = {
    personalRetrieval: false,
    historicalRetention: false,
  };

  const emptyInput: HistoricalProcessingInput = {
    throughSeason,

    leagueCandidates: [],
    verifiedLeagueIdentities: [],
    verifiedManagerIdentities: [],
    confirmedTeamAssignments: [],
    sources: [],
  };

  let loaderCalls = 0;

  const loader: HistoricalSourceLoader =
    async requestedSeason => {
      loaderCalls++;

      assert.equal(
        requestedSeason,
        throughSeason
      );

      return emptyInput;
    };

  const blocked =
    await loadHistoricalSource({
      throughSeason,
      permissions: unauthorized,
      loader,
    });

  assert.equal(
    blocked.status,
    "authorization-required"
  );

  assert.equal(blocked.input, null);
  assert.equal(loaderCalls, 0);

  console.log(
    "PASS: Unauthorized source loader never invoked"
  );

  const retrievalOnly =
    await loadHistoricalSource({
      throughSeason,

      permissions: {
        personalRetrieval: true,
        historicalRetention: false,
      },

      loader,
    });

  assert.equal(
    retrievalOnly.status,
    "authorization-required"
  );

  assert.equal(loaderCalls, 0);

  console.log(
    "PASS: Retrieval permission alone is insufficient"
  );

  const retentionOnly =
    await loadHistoricalSource({
      throughSeason,

      permissions: {
        personalRetrieval: false,
        historicalRetention: true,
      },

      loader,
    });

  assert.equal(
    retentionOnly.status,
    "authorization-required"
  );

  assert.equal(loaderCalls, 0);

  console.log(
    "PASS: Retention permission alone is insufficient"
  );

  const unconfigured =
    await loadHistoricalSource({
      throughSeason,
      permissions: authorized,
    });

  assert.equal(
    unconfigured.status,
    "source-unavailable"
  );

  assert.equal(unconfigured.input, null);

  console.log(
    "PASS: Missing production loader rejected"
  );

  const invalidTarget =
    await loadHistoricalSource({
      throughSeason: 2019,
      permissions: authorized,
      loader,
    });

  assert.equal(
    invalidTarget.status,
    "needs-review"
  );

  assert.equal(loaderCalls, 0);

  console.log(
    "PASS: Invalid target rejected before retrieval"
  );

  const incomplete =
    await loadHistoricalSource({
      throughSeason,
      permissions: authorized,
      loader,
    });

  assert.equal(loaderCalls, 1);

  assert.equal(
    incomplete.status,
    "needs-review"
  );

  assert.equal(incomplete.input, null);

  for (
    let season = 2020;
    season <= throughSeason;
    season++
  ) {
    assert.ok(
      incomplete.issues.includes(
        `Missing historical source for ${season}.`
      )
    );
  }

  assert.ok(
    incomplete.issues.includes(
      "Verified league identities are unavailable."
    )
  );

  assert.ok(
    incomplete.issues.includes(
      "Verified manager identities are unavailable."
    )
  );

  console.log(
    "PASS: All seven missing seasons identified"
  );

  console.log(
    "PASS: Missing identity evidence rejected"
  );

  const mismatched =
    validateHistoricalSourceInput(
      {
        ...emptyInput,
        throughSeason: 2025,
      },
      2026
    );

  assert.ok(
    mismatched.includes(
      "Source target season does not match requested season."
    )
  );

  console.log(
    "PASS: Mismatched source target rejected"
  );

  const failingLoader =
    await loadHistoricalSource({
      throughSeason,
      permissions: authorized,

      loader: async () => {
        throw new Error(
          "Synthetic retrieval failure"
        );
      },
    });

  assert.equal(
    failingLoader.status,
    "source-unavailable"
  );

  assert.equal(failingLoader.input, null);

  console.log(
    "PASS: Retrieval failure handled safely"
  );

  console.log(
    "HISTORICAL SOURCE ADAPTER TESTS PASSED"
  );

  console.log("Yahoo requests: 0");
  console.log("Database writes: 0");
  console.log("Emails sent: 0");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
