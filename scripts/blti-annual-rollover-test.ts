import assert from "node:assert/strict";

import {
  determineBltiValuationSeason,
  determineBltiValuationPhase,
  verifyBltiSeasonSnapshot,
} from "../lib/blti-annual-season-policy";

import {
  calculateBltiPreseasonGrade,
  type BltiPreseasonEvidence,
} from "../lib/blti-preseason-valuation";

import {
  selectCurrentBltiSnapshot,
} from "../lib/blti-season-snapshot-selection";

const now =
  new Date("2027-08-20T12:00:00Z");

assert.equal(
  determineBltiValuationSeason(
    new Date("2027-01-15T12:00:00Z")
  ),
  2026
);

assert.equal(
  determineBltiValuationSeason(
    new Date("2027-03-01T12:00:00Z")
  ),
  2027
);

assert.equal(
  determineBltiValuationSeason(now),
  2027
);

assert.equal(
  determineBltiValuationSeason(
    new Date("2028-08-20T12:00:00Z")
  ),
  2028
);

assert.equal(
  determineBltiValuationPhase(0),
  "preseason"
);

assert.equal(
  determineBltiValuationPhase(1),
  "regular-season"
);

const oldSnapshot = {
  season: 2026,
  throughWeek: 18,
  calculatedAt: now.toISOString(),
};

assert.equal(
  verifyBltiSeasonSnapshot(
    oldSnapshot,
    now
  ).valid,
  false
);

assert.equal(
  selectCurrentBltiSnapshot(
    [oldSnapshot],
    now
  ),
  null
);

const preseasonSnapshot = {
  season: 2027,
  throughWeek: 0,
  calculatedAt: now.toISOString(),
};

assert.deepEqual(
  selectCurrentBltiSnapshot(
    [oldSnapshot, preseasonSnapshot],
    now
  ),
  preseasonSnapshot
);

const weekOneSnapshot = {
  season: 2027,
  throughWeek: 1,
  calculatedAt: now.toISOString(),
};

assert.deepEqual(
  selectCurrentBltiSnapshot(
    [preseasonSnapshot, weekOneSnapshot],
    now
  ),
  weekOneSnapshot
);

const staleSnapshot = {
  season: 2027,
  throughWeek: 0,
  calculatedAt:
    new Date(
      now.getTime() - 72 * 3600000
    ).toISOString(),
};

assert.equal(
  selectCurrentBltiSnapshot(
    [staleSnapshot],
    now
  ),
  null
);

function evidence(
  source: string,
  value: number,
  season = 2027,
  playerId = "veteran-rb"
): BltiPreseasonEvidence {
  return {
    playerId,
    season,
    position: "RB",
    source,
    retrievedAt: now.toISOString(),
    redraftVerified: true,
    normalizedValue: value,
  };
}

const veteran =
  calculateBltiPreseasonGrade({
    playerId: "veteran-rb",
    season: 2027,
    position: "RB",
    now,

    evidence: [
      evidence("source-a", 72),
      evidence("source-b", 78),
      evidence("source-c", 75),

      // Previous-year value must be ignored.
      evidence("source-d", 99.9, 2026),
    ],
  });

assert.equal(veteran.grade, 75);
assert.equal(veteran.sourceCount, 3);

const rookie =
  calculateBltiPreseasonGrade({
    playerId: "rookie-rb",
    season: 2027,
    position: "RB",
    now,

    evidence: [
      evidence(
        "source-a", 64, 2027, "rookie-rb"
      ),
      evidence(
        "source-b", 70, 2027, "rookie-rb"
      ),
      evidence(
        "source-c", 67, 2027, "rookie-rb"
      ),
    ],
  });

assert.equal(rookie.grade, 67);

const oldEvidenceOnly =
  calculateBltiPreseasonGrade({
    playerId: "veteran-rb",
    season: 2027,
    position: "RB",
    now,

    evidence: [
      evidence("source-a", 99, 2026),
      evidence("source-b", 98, 2026),
    ],
  });

assert.equal(oldEvidenceOnly.grade, null);

const duplicateSource =
  calculateBltiPreseasonGrade({
    playerId: "veteran-rb",
    season: 2027,
    position: "RB",
    now,

    evidence: [
      evidence("source-a", 90),
      evidence("source-a", 95),
    ],
  });

assert.equal(duplicateSource.grade, null);

const unverified =
  calculateBltiPreseasonGrade({
    playerId: "veteran-rb",
    season: 2027,
    position: "RB",
    now,

    evidence: [
      {
        ...evidence("source-a", 90),
        redraftVerified: false,
      },
      evidence("source-b", 80),
    ],
  });

assert.equal(unverified.grade, null);

console.table([
  {
    scenario: "New season reset",
    passed: true,
  },
  {
    scenario: "Prior-season snapshot rejection",
    passed: true,
  },
  {
    scenario: "Independent veteran grade",
    grade: veteran.grade,
    passed: true,
  },
  {
    scenario: "Rookie preseason eligibility",
    grade: rookie.grade,
    passed: true,
  },
  {
    scenario: "Week 1 transition",
    passed: true,
  },
  {
    scenario: "Missing current-season evidence",
    passed: true,
  },
]);

console.log(
  "BLTI annual rollover tests passed."
);
