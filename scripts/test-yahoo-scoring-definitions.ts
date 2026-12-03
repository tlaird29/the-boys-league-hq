import assert from "node:assert/strict";

import {
  extractYahooStatDefinitions,
  reconcileYahooScoringDefinitions,
  YAHOO_SCORING_DEFINITION_POLICY,
} from "../lib/yahoo-scoring-definitions";

const fixture = {
  stat_categories: {
    stats: {
      "0": {
        stat: {
          stat_id: "fixture-pass",
          name: "Passing Touchdowns",
        },
      },

      "1": {
        stat: {
          stat_id: "fixture-rec",
          name: "Receptions",
        },
      },

      "2": {
        stat: {
          stat_id: "fixture-yard",
          name: "Passing Yards",
        },
      },

      "3": {
        stat: {
          stat_id: "fixture-int",
          name: "Interceptions",
        },
      },

      count: 4,
    },
  },

  unrelated_data: {
    stat_id: "unrelated",
    name: "Unrelated Statistic",
  },
};

const extracted =
  extractYahooStatDefinitions(fixture);

assert.equal(
  extracted.containerCount,
  1
);

assert.equal(
  extracted.definitions.length,
  4
);

assert.equal(
  extracted.invalidEntries,
  0
);

assert.ok(
  !extracted.definitions.some(
    definition =>
      definition.statId === "unrelated"
  )
);

const modifiers = [
  {
    statId: "fixture-pass",
    value: 6,
  },
  {
    statId: "fixture-rec",
    value: 1,
  },
  {
    statId: "fixture-yard",
    value: 0.04,
  },
  {
    statId: "fixture-int",
    value: -1,
  },
];

const verified =
  reconcileYahooScoringDefinitions(
    modifiers,
    extracted.definitions
  );

assert.equal(
  verified.status,
  "definitions-reconciled"
);

assert.equal(
  verified.mappedCount,
  4
);

assert.equal(
  verified.unmappedCount,
  0
);

assert.equal(
  verified.fullPprVerified,
  true
);

assert.equal(
  verified.sixPointPassingTouchdownsVerified,
  true
);

assert.equal(
  verified.expectedCoreScoringVerified,
  true
);

assert.equal(
  verified.liveYahooEvidenceVerified,
  false
);

assert.equal(
  verified.databaseWrites,
  0
);

const missing =
  reconcileYahooScoringDefinitions(
    modifiers,
    extracted.definitions.filter(
      definition =>
        definition.statId !== "fixture-rec"
    )
  );

assert.equal(
  missing.unmappedCount,
  1
);

assert.equal(
  missing.fullPprVerified,
  false
);

assert.equal(
  missing.expectedCoreScoringVerified,
  false
);

const halfPpr =
  reconcileYahooScoringDefinitions(
    modifiers.map(modifier =>
      modifier.statId === "fixture-rec"
        ? {
            ...modifier,
            value: 0.5,
          }
        : modifier
    ),
    extracted.definitions
  );

assert.equal(
  halfPpr.receptions.definitionVerified,
  true
);

assert.equal(
  halfPpr.receptions.actualValue,
  0.5
);

assert.equal(
  halfPpr.fullPprVerified,
  false
);

const fourPointPassing =
  reconcileYahooScoringDefinitions(
    modifiers.map(modifier =>
      modifier.statId === "fixture-pass"
        ? {
            ...modifier,
            value: 4,
          }
        : modifier
    ),
    extracted.definitions
  );

assert.equal(
  fourPointPassing
    .sixPointPassingTouchdownsVerified,
  false
);

const conflictingDefinitions =
  reconcileYahooScoringDefinitions(
    modifiers,
    [
      ...extracted.definitions,
      {
        statId: "fixture-rec",
        name: "Rushing Attempts",
      },
    ]
  );

assert.equal(
  conflictingDefinitions.fullPprVerified,
  false
);

assert.ok(
  conflictingDefinitions.issues.length > 0
);

const duplicateModifiers =
  reconcileYahooScoringDefinitions(
    [
      ...modifiers,
      {
        statId: "fixture-pass",
        value: 4,
      },
    ],
    extracted.definitions
  );

assert.equal(
  duplicateModifiers
    .sixPointPassingTouchdownsVerified,
  false
);

const duplicateRuleNames =
  reconcileYahooScoringDefinitions(
    [
      ...modifiers,
      {
        statId: "fixture-extra-rec",
        value: 1,
      },
    ],
    [
      ...extracted.definitions,
      {
        statId: "fixture-extra-rec",
        name: "Receptions",
      },
    ]
  );

assert.equal(
  duplicateRuleNames.fullPprVerified,
  false
);

const invalidValue =
  reconcileYahooScoringDefinitions(
    modifiers.map(modifier =>
      modifier.statId === "fixture-pass"
        ? {
            ...modifier,
            value: NaN,
          }
        : modifier
    ),
    extracted.definitions
  );

assert.equal(
  invalidValue
    .sixPointPassingTouchdownsVerified,
  false
);

const empty =
  reconcileYahooScoringDefinitions(
    [],
    []
  );

assert.equal(
  empty.allModifierDefinitionsReconciled,
  false
);

assert.equal(
  empty.expectedCoreScoringVerified,
  false
);

const missingDefinitions =
  extractYahooStatDefinitions({});

assert.equal(
  missingDefinitions.definitions.length,
  0
);

const malformedDefinitions =
  extractYahooStatDefinitions({
    stat_categories: {
      stats: [
        {
          stat: {
            stat_id: "fixture-invalid",
          },
        },
      ],
    },
  });

assert.equal(
  malformedDefinitions.invalidEntries,
  1
);

assert.equal(
  YAHOO_SCORING_DEFINITION_POLICY
    .historicalRetention,
  false
);

assert.equal(
  YAHOO_SCORING_DEFINITION_POLICY
    .publicationEnabled,
  false
);

assert.equal(
  YAHOO_SCORING_DEFINITION_POLICY
    .automaticRetrieval,
  false
);

console.log(
  "PASS: Source stat definition extraction"
);

console.log(
  "PASS: Scoring modifier reconciliation"
);

console.log(
  "PASS: Full-PPR verification"
);

console.log(
  "PASS: Six-point passing touchdown verification"
);

console.log(
  "PASS: Historical scoring differences"
);

console.log(
  "PASS: Missing definition protection"
);

console.log(
  "PASS: Conflicting definition protection"
);

console.log(
  "PASS: Duplicate modifier protection"
);

console.log(
  "PASS: Ambiguous scoring rule protection"
);

console.log(
  "PASS: Invalid scoring value protection"
);

console.log(
  "PASS: Empty configuration protection"
);

console.log(
  "PASS: Historical retention disabled"
);

console.log(
  "ALL YAHOO SCORING DEFINITION TESTS PASSED"
);