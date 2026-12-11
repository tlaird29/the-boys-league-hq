import assert from "node:assert/strict";

import {
  SEASON_AWARD_DEFINITIONS,
  createPendingSeasonAwards,
  type SeasonAward,
} from "../lib/season-award-types";

import {
  validateAnnualAwardEvidence,
  type AnnualAwardEvidence,
} from "../lib/annual-award-evidence-validation";

const season = 2025;

const awards: SeasonAward[] =
  SEASON_AWARD_DEFINITIONS.map(
    definition => ({
      ...definition,
      season,
      status:
        definition.method === "automatic"
          ? "calculated"
          : "approved",

      recipients: [
        {
          managerId: "fixture-manager",
          managerName: "Fixture Manager",
          teamName: "Fixture Team",

          value:
            definition.id === "goat-of-year" ||
            definition.id === "bum-of-year"
              ? 4
              : 100,

          unit:
            definition.id === "goat-of-year" ||
            definition.id === "bum-of-year"
              ? "trophies"
              : "points",

          evidence: "Synthetic regression fixture.",
        },
      ],

      explanation: "Regression fixture.",
    })
  );

const edition: AnnualAwardEvidence = {
  season,
  seasonComplete: true,
  historicalCoverageVerified: true,
  publicationAuthorized: true,
  awards,
};

const complete =
  validateAnnualAwardEvidence(edition);

assert.equal(complete.valid, true);
assert.equal(complete.complete, true);
assert.equal(complete.publicationReady, true);
assert.equal(complete.automaticCompleted, 7);
assert.equal(complete.reviewedCompleted, 7);

assert.equal(
  complete.automaticPublicationEnabled,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    publicationAuthorized: false,
  }).publicationReady,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    seasonComplete: false,
  }).publicationReady,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    historicalCoverageVerified: false,
  }).publicationReady,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    awards: createPendingSeasonAwards(
      season,
      true
    ),
  }).complete,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    awards: [...awards, awards[0]],
  }).valid,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    awards: awards.map(award =>
      award.id === "champion"
        ? { ...award, season: 2024 }
        : award
    ),
  }).valid,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    awards: awards.map(award =>
      award.id === "manager-of-year"
        ? { ...award, status: "calculated" }
        : award
    ),
  }).publicationReady,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    awards: awards.map(award =>
      award.id === "bum-of-year"
        ? {
            ...award,
            recipients: [
              {
                ...award.recipients[0],
                value: 0,
              },
            ],
          }
        : award
    ),
  }).valid,
  false
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    awards: awards.map(award =>
      award.id === "goat-of-year"
        ? {
            ...award,
            recipients: [
              award.recipients[0],
              {
                ...award.recipients[0],
                managerId: "second-manager",
                managerName: "Second Manager",
                teamName: "Second Team",
              },
            ],
          }
        : award
    ),
  }).complete,
  true
);

assert.equal(
  validateAnnualAwardEvidence({
    ...edition,
    awards: awards.map(award =>
      award.id === "champion"
        ? {
            ...award,
            recipients: [
              {
                ...award.recipients[0],
                evidence: "",
              },
            ],
          }
        : award
    ),
  }).valid,
  false
);

console.table([
  {
    test: "All 14 annual award categories",
    passed: true,
  },
  {
    test: "Seven automatic awards",
    passed: true,
  },
  {
    test: "Seven reviewed awards",
    passed: true,
  },
  {
    test: "Publication authorization",
    passed: true,
  },
  {
    test: "Completed season requirement",
    passed: true,
  },
  {
    test: "Historical coverage requirement",
    passed: true,
  },
  {
    test: "Duplicate award rejection",
    passed: true,
  },
  {
    test: "Cross-season award rejection",
    passed: true,
  },
  {
    test: "Commissioner approval requirement",
    passed: true,
  },
  {
    test: "Annual trophy validation",
    passed: true,
  },
  {
    test: "Shared annual trophy support",
    passed: true,
  },
  {
    test: "Missing evidence rejection",
    passed: true,
  },
]);

console.log(
  "Annual award evidence tests passed."
);
