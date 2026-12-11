import assert from "node:assert/strict";

import {
  SEASON_AWARD_DEFINITIONS,
  type SeasonAward,
} from "../lib/season-award-types";

import {
  approveAnnualAwardReview,
  prepareAnnualAwardReview,
  type AnnualAwardReview,
  type AnnualAwardSelection,
} from "../lib/annual-award-review";

const season = 2025;

const recipient = {
  managerId: "manager-1",
  managerName: "Fixture Manager",
  teamName: "Fixture Team",
  evidence: "Synthetic test evidence.",
};

const awards: SeasonAward[] =
  SEASON_AWARD_DEFINITIONS.map(
    definition => ({
      ...definition,
      season,

      status:
        definition.method === "automatic"
          ? "calculated"
          : "awaiting-review",

      recipients:
        definition.method === "automatic"
          ? [{
              ...recipient,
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
            }]
          : [],

      explanation: "Synthetic test fixture.",
    })
  );

const review: AnnualAwardReview = {
  season,
  revision: 1,
  status: "awaiting-review",
  awards,
  eligibleManagerIds: ["manager-1", "manager-2"],
  issues: [],
  approvedAt: null,
  approvedBy: null,
  publicationEnabled: false,
};

const selections: AnnualAwardSelection[] =
  SEASON_AWARD_DEFINITIONS
    .filter(
      definition => definition.method === "review"
    )
    .map(definition => ({
      awardId: definition.id,
      recipients: [{ ...recipient }],
      explanation: "Commissioner fixture selection.",
    }));

const request = {
  season,
  revision: 1,
  commissionerId: "commissioner-fixture",
  commissionerAuthorized: true,
  selections,
};

const now =
  new Date("2026-01-15T12:00:00Z");

const approved =
  approveAnnualAwardReview(
    review,
    request,
    now
  );

assert.equal(
  approved.status,
  "approved"
);

assert.equal(
  approved.revision,
  2
);

assert.equal(
  approved.approvedAt,
  now.toISOString()
);

assert.equal(
  approved.approvedBy,
  request.commissionerId
);

assert.equal(
  approved.publicationEnabled,
  false
);

assert.equal(
  approved.awards.filter(
    award => award.status === "approved"
  ).length,
  7
);

assert.deepEqual(
  approved.awards.filter(
    award => award.method === "automatic"
  ),
  review.awards.filter(
    award => award.method === "automatic"
  )
);

assert.equal(
  approveAnnualAwardReview(
    review,
    {
      ...request,
      commissionerAuthorized: false,
    },
    now
  ).status,
  "awaiting-review"
);

assert.equal(
  approveAnnualAwardReview(
    review,
    {
      ...request,
      revision: 0,
    },
    now
  ).status,
  "awaiting-review"
);

assert.equal(
  approveAnnualAwardReview(
    review,
    {
      ...request,
      season: 2024,
    },
    now
  ).status,
  "awaiting-review"
);

assert.equal(
  approveAnnualAwardReview(
    review,
    {
      ...request,
      selections: selections.slice(0, 6),
    },
    now
  ).status,
  "awaiting-review"
);

assert.equal(
  approveAnnualAwardReview(
    review,
    {
      ...request,
      selections: [
        ...selections.slice(0, 6),
        selections[0],
      ],
    },
    now
  ).status,
  "awaiting-review"
);

assert.equal(
  approveAnnualAwardReview(
    review,
    {
      ...request,
      selections: selections.map(
        (selection, index) =>
          index === 0
            ? {
                ...selection,
                recipients: [{
                  ...recipient,
                  managerId: "nonparticipant",
                }],
              }
            : selection
      ),
    },
    now
  ).status,
  "awaiting-review"
);

assert.equal(
  approveAnnualAwardReview(
    review,
    {
      ...request,
      selections: selections.map(
        (selection, index) =>
          index === 0
            ? {
                ...selection,
                recipients: [{
                  ...recipient,
                  evidence: "",
                }],
              }
            : selection
      ),
    },
    now
  ).status,
  "awaiting-review"
);

const repeatedApproval =
  approveAnnualAwardReview(
    approved,
    request,
    now
  );

assert.equal(
  repeatedApproval.revision,
  2
);

assert.ok(
  repeatedApproval.issues.length > 0
);

const incompleteSeason =
  prepareAnnualAwardReview({
    season: 2026,
    games: [],
    finalSeason: null,
    historicalCoverageVerified: false,
    regularSeasonEndWeek: 14,
    startWeek: 1,
  });

assert.equal(
  incompleteSeason.status,
  "blocked"
);

assert.equal(
  incompleteSeason.publicationEnabled,
  false
);

console.table([
  {
    test: "Seven reviewed awards approved",
    passed: true,
  },
  {
    test: "Automatic awards preserved",
    passed: true,
  },
  {
    test: "Unauthorized approval rejected",
    passed: true,
  },
  {
    test: "Stale revision rejected",
    passed: true,
  },
  {
    test: "Cross-season approval rejected",
    passed: true,
  },
  {
    test: "Incomplete selections rejected",
    passed: true,
  },
  {
    test: "Duplicate selections rejected",
    passed: true,
  },
  {
    test: "Nonparticipant rejected",
    passed: true,
  },
  {
    test: "Missing evidence rejected",
    passed: true,
  },
  {
    test: "Repeated approval blocked",
    passed: true,
  },
  {
    test: "Incomplete season blocked",
    passed: true,
  },
]);

console.log(
  "Annual award review tests passed."
);
