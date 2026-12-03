import assert from "node:assert/strict";

import {
  createSeasonCoveragePlan,
  validateSeasonCoverage,
  SEASON_COVERAGE_POLICY,
  type SeasonCoverageInput,
  type WeekCoverageEvidence,
} from "../lib/yahoo-season-coverage";

const historical: SeasonCoverageInput = {
  season: 2025,
  startWeek: 1,
  regularSeasonEndWeek: 14,
  championshipWeek: 17,
  completedThroughWeek: 17,
};

const teamKeys = Array.from(
  { length: 10 },
  (_, index) => `fixture.t.${index + 1}`
);

function regularWeek(
  week: number
): WeekCoverageEvidence {
  return {
    week,
    scoringFinal: true,
    teamKeys: [...teamKeys],
    matchupCount: 5,
    phase: "regular-season",
  };
}

function playoffWeek(
  week: number,
  teamCount: number
): WeekCoverageEvidence {
  return {
    week,
    scoringFinal: true,
    teamKeys: teamKeys.slice(0, teamCount),
    matchupCount: teamCount / 2,
    phase: "playoffs",
  };
}

const plan =
  createSeasonCoveragePlan(historical);

assert.equal(
  plan.expectedRegularSeasonWeeks,
  14
);

assert.equal(
  plan.expectedPlayoffWeeks,
  3
);

assert.equal(plan.eligibleWeekCount, 17);

assert.equal(
  plan.estimatedExistingApiRequests,
  34
);

assert.equal(
  plan.estimatedOptimizedApiRequests,
  18
);

assert.equal(plan.seasonReportedComplete, true);

assert.equal(plan.batches.length, 6);

for (const batch of plan.batches) {
  assert.ok(batch.weeks.length <= 3);

  assert.ok(
    batch.weeks.every(
      week =>
        batch.phase === "regular-season"
          ? week <= 14
          : week > 14
    )
  );
}

assert.deepEqual(
  plan.batches.flatMap(batch => batch.weeks),
  Array.from(
    { length: 17 },
    (_, index) => index + 1
  )
);

const evidence = [
  ...Array.from(
    { length: 14 },
    (_, index) => regularWeek(index + 1)
  ),

  playoffWeek(15, 6),
  playoffWeek(16, 4),
  playoffWeek(17, 2),
];

const complete =
  validateSeasonCoverage(
    historical,
    evidence
  );

assert.equal(
  complete.regularSeasonComplete,
  true
);

assert.equal(
  complete.verifiedRegularSeasonWeeks.length,
  14
);

assert.deepEqual(
  complete.observedPlayoffWeeks,
  [15, 16, 17]
);

assert.equal(
  complete.allRequestedWeeksObserved,
  true
);

assert.equal(
  complete.playoffCoverageVerified,
  false
);

assert.equal(
  complete.championshipVerified,
  false
);

assert.equal(
  complete.fullSeasonVerified,
  false
);

const current: SeasonCoverageInput = {
  ...historical,
  season: 2026,
  completedThroughWeek: 12,
};

const currentPlan =
  createSeasonCoveragePlan(current);

assert.equal(
  currentPlan.eligibleWeekCount,
  12
);

assert.equal(
  currentPlan.remainingWeekCount,
  5
);

assert.equal(
  currentPlan.seasonReportedComplete,
  false
);

const currentEvidence = evidence.filter(
  item => item.week <= 12
);

const currentCoverage =
  validateSeasonCoverage(
    current,
    currentEvidence
  );

assert.equal(
  currentCoverage
    .completedRegularSeasonCoverageVerified,
  true
);

assert.equal(
  currentCoverage.regularSeasonComplete,
  false
);

assert.equal(
  currentCoverage.fullSeasonVerified,
  false
);

const missing =
  validateSeasonCoverage(
    historical,
    evidence.filter(
      item => item.week !== 7
    )
  );

assert.deepEqual(missing.missingWeeks, [7]);

assert.equal(
  missing.regularSeasonComplete,
  false
);

const duplicates =
  validateSeasonCoverage(
    historical,
    [...evidence, regularWeek(1)]
  );

assert.ok(
  duplicates.invalidWeeks.includes(1)
);

assert.equal(
  duplicates.regularSeasonComplete,
  false
);

const inconsistentTeams =
  evidence.map(item =>
    item.week === 5
      ? {
          ...item,
          teamKeys: [
            ...teamKeys.slice(0, 9),
            "unexpected.t.99",
          ],
        }
      : item
  );

const inconsistent =
  validateSeasonCoverage(
    historical,
    inconsistentTeams
  );

assert.ok(
  inconsistent.invalidWeeks.includes(5)
);

const incompleteScoring =
  evidence.map(item =>
    item.week === 8
      ? {
          ...item,
          scoringFinal: false,
        }
      : item
  );

assert.ok(
  validateSeasonCoverage(
    historical,
    incompleteScoring
  ).invalidWeeks.includes(8)
);

const incorrectPhase =
  evidence.map(item =>
    item.week === 10
      ? {
          ...item,
          phase: "playoffs" as const,
        }
      : item
  );

assert.ok(
  validateSeasonCoverage(
    historical,
    incorrectPhase
  ).invalidWeeks.includes(10)
);

const partialRegularWeek =
  evidence.map(item =>
    item.week === 3
      ? {
          ...item,
          teamKeys: teamKeys.slice(0, 8),
          matchupCount: 4,
        }
      : item
  );

assert.ok(
  validateSeasonCoverage(
    historical,
    partialRegularWeek
  ).invalidWeeks.includes(3)
);

const unexpectedFutureWeek =
  validateSeasonCoverage(
    current,
    [...currentEvidence, regularWeek(13)]
  );

assert.ok(
  unexpectedFutureWeek.issues.length > 0
);

assert.equal(
  unexpectedFutureWeek
    .completedRegularSeasonCoverageVerified,
  false
);

const originalSeason =
  createSeasonCoveragePlan({
    season: 2020,
    startWeek: 1,
    regularSeasonEndWeek: 13,
    championshipWeek: 16,
    completedThroughWeek: 16,
  });

assert.equal(
  originalSeason.maximumWeek,
  17
);

assert.throws(() =>
  createSeasonCoveragePlan({
    ...historical,
    season: 2020,
    championshipWeek: 18,
  })
);

assert.throws(() =>
  createSeasonCoveragePlan({
    ...historical,
    championshipWeek: 14,
  })
);

assert.throws(() =>
  createSeasonCoveragePlan({
    ...historical,
    startWeek: 0,
  })
);

assert.throws(() =>
  createSeasonCoveragePlan({
    ...historical,
    completedThroughWeek: 19,
  })
);

assert.throws(() =>
  createSeasonCoveragePlan({
    ...historical,
    regularSeasonEndWeek: 14.5,
  })
);

assert.equal(
  SEASON_COVERAGE_POLICY
    .maximumConcurrentRequests,
  1
);

assert.equal(
  SEASON_COVERAGE_POLICY
    .automaticRetries,
  false
);

assert.equal(
  SEASON_COVERAGE_POLICY
    .fullSeasonRetrievalEnabled,
  false
);

assert.equal(
  SEASON_COVERAGE_POLICY
    .historicalRetention,
  false
);

assert.equal(
  SEASON_COVERAGE_POLICY
    .publicationEnabled,
  false
);

assert.equal(plan.yahooRequests, 0);
assert.equal(plan.databaseWrites, 0);
assert.equal(complete.databaseWrites, 0);

console.log(
  "PASS: Historical season planning"
);

console.log(
  "PASS: Current season boundaries"
);

console.log(
  "PASS: Regular-season coverage"
);

console.log(
  "PASS: Variable playoff participation"
);

console.log(
  "PASS: Missing and duplicate weeks"
);

console.log(
  "PASS: Team identity consistency"
);

console.log(
  "PASS: Incomplete scoring protection"
);

console.log(
  "PASS: Future week exclusion"
);

console.log(
  "PASS: 2020 schedule boundaries"
);

console.log(
  "PASS: Request budget planning"
);

console.log(
  "PASS: Restricted permissions preserved"
);

console.log(
  "ALL SEASON COVERAGE TESTS PASSED"
);