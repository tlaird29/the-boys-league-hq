
import assert from "node:assert/strict";

import {
  buildHistoricalCollectionPlan,
  allocateHistoricalSeasonBudget,
} from "../lib/historical-collection-plan";

const cutoffs = {
  2020: 17,
  2021: 18,
  2022: 18,
  2023: 18,
  2024: 18,
  2025: 18,
  2026: 13,
};

// Synthetic cutoffs used exclusively
// for request planning tests.
// These are not verified league results.

const plan =
  buildHistoricalCollectionPlan(
    2026,
    cutoffs,
    200
  );

assert.equal(
  plan.seasons.length,
  7
);

assert.deepEqual(
  plan.seasons.map(
    season => season.season
  ),
  [
    2020,
    2021,
    2022,
    2023,
    2024,
    2025,
    2026,
  ]
);

assert.equal(
  plan.minimumTotalRequests,
  148
);

assert.equal(
  new Set(
    plan.seasons.map(
      season => season.leagueKey
    )
  ).size,
  7
);

console.log(
  "PASS: Seven-season collection plan"
);

assert.throws(
  () => buildHistoricalCollectionPlan(
    2019,
    cutoffs,
    200
  ),
  /Invalid historical collection target/
);

assert.throws(
  () => buildHistoricalCollectionPlan(
    2027,
    cutoffs,
    200
  ),
  /Invalid historical collection target/
);

console.log(
  "PASS: Unauthorized target seasons rejected"
);

assert.throws(
  () => buildHistoricalCollectionPlan(
    2026,
    {
      ...cutoffs,
      2020: 18,
    },
    200
  ),
  /Invalid verified cutoff/
);

assert.throws(
  () => buildHistoricalCollectionPlan(
    2026,
    {
      ...cutoffs,
      2026: 0,
    },
    200
  ),
  /Invalid verified cutoff/
);

assert.throws(
  () => buildHistoricalCollectionPlan(
    2026,
    {},
    200
  ),
  /Invalid verified cutoff/
);

console.log(
  "PASS: Missing and invalid cutoffs rejected"
);

assert.throws(
  () => buildHistoricalCollectionPlan(
    2026,
    cutoffs,
    147
  ),
  /Insufficient total historical request budget/
);

console.log(
  "PASS: Insufficient total budget rejected"
);

const exactBudgetPlan =
  buildHistoricalCollectionPlan(
    2026,
    cutoffs,
    148
  );

assert.equal(
  allocateHistoricalSeasonBudget(
    exactBudgetPlan,
    2020,
    148
  ),
  21
);

assert.equal(
  allocateHistoricalSeasonBudget(
    plan,
    2020,
    200
  ),
  50
);

console.log(
  "PASS: Existing coordinator limit preserved"
);

let remaining = 148;

for (const entry of exactBudgetPlan.seasons) {

  const allocation =
    allocateHistoricalSeasonBudget(
      exactBudgetPlan,
      entry.season,
      remaining
    );

  assert.equal(
    allocation,
    entry.minimumRequestBudget
  );

  remaining -= allocation;
}

assert.equal(remaining, 0);

console.log(
  "PASS: Later season budgets protected"
);

assert.throws(
  () => allocateHistoricalSeasonBudget(
    exactBudgetPlan,
    2020,
    147
  ),
  /Insufficient remaining budget/
);

assert.throws(
  () => allocateHistoricalSeasonBudget(
    plan,
    2019,
    200
  ),
  /Season is not in the collection plan/
);

console.log(
  "PASS: Budget exhaustion safeguards"
);

console.log(
  "PRODUCTION HISTORICAL PLANNING TESTS PASSED"
);

console.log("Live Yahoo requests: 0");
console.log("Historical database writes: 0");
console.log("Public records published: 0");
