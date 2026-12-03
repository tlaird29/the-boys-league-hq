import assert from "node:assert/strict";

import {
  extractYahooScoringModifiers,
  validateYahooLeagueSettings,
} from "../lib/yahoo-league-settings";

import {
  validateYahooPlayoffBracket,
  type PlayoffMatchupEvidence,
  type PlayoffValidationInput,
} from "../lib/yahoo-playoff-validation";

import {
  assessYahooRequestBudget,
  assertYahooFullSeasonBudget,
} from "../lib/yahoo-request-budget";

const scoringFixture = {
  stat_modifiers: {
    stats: {
      "0": {
        stat: {
          stat_id: 4,
          value: "6",
        },
      },
      "1": {
        stat_modifier: {
          stat_id: 11,
          value: "1",
        },
      },
      "2": {
        stat: {
          stat_id: 7,
          value: "-2",
        },
      },
      "3": {
        stat: {
          stat_id: 8,
          value: 0,
        },
      },
      count: 4,
    },
  },

  unrelated_statistics: {
    stat_id: 999,
    value: 100,
  },
};

const scoring =
  extractYahooScoringModifiers(
    scoringFixture
  );

assert.equal(
  scoring.modifierCount,
  4
);

assert.equal(
  scoring.containerCount,
  1
);

assert.equal(
  scoring.uniqueScoringModifiers,
  true
);

assert.deepEqual(
  scoring.modifiers.map(
    modifier => modifier.value
  ),
  [6, 1, -2, 0]
);

assert.ok(
  !scoring.modifiers.some(
    modifier =>
      modifier.statId === "999"
  )
);

assert.equal(
  scoring.scoringRulesFullyVerified,
  false
);

const emptyScoring =
  extractYahooScoringModifiers({});

assert.equal(
  emptyScoring.modifierCount,
  0
);

assert.equal(
  emptyScoring.uniqueScoringModifiers,
  false
);

assert.equal(
  emptyScoring.containerCount,
  0
);

const malformedScoring =
  extractYahooScoringModifiers({
    stat_modifiers: {
      stats: [
        {
          stat: {
            stat_id: 1,
            value: "",
          },
        },
        {
          stat: {
            stat_id: 2,
            value: null,
          },
        },
        {
          stat: {
            stat_id: 3,
            value: "invalid",
          },
        },
      ],
    },
  });

assert.equal(
  malformedScoring.invalidEntries,
  3
);

assert.equal(
  malformedScoring.modifierCount,
  0
);

const duplicatedScoring =
  extractYahooScoringModifiers({
    stat_modifiers: {
      stats: [
        {
          stat: {
            stat_id: 1,
            value: 6,
          },
        },
        {
          stat: {
            stat_id: 1,
            value: 4,
          },
        },
      ],
    },
  });

assert.equal(
  duplicatedScoring.uniqueScoringModifiers,
  false
);

const key = "470.l.90718";

function metadata(
  finished?: boolean
) {
  return {
    fantasy_content: {
      league: [
        {
          league_key: key,
          season: "2026",
          name: "THE BOYS",
          num_teams: 10,
          start_week: 1,
          end_week: 17,
          current_week: 13,

          ...(finished === undefined
            ? {}
            : {
                is_finished: finished,
              }),
        },
      ],
    },
  };
}

const settings = {
  fantasy_content: {
    league: [
      {
        league_key: key,
      },
      {
        settings: {
          uses_playoff: true,
          playoff_start_week: 15,
          num_playoff_teams: 8,
          scoring_type: "head",
          ...scoringFixture,
        },
      },
    ],
  },
};

const ongoing =
  validateYahooLeagueSettings(
    key,
    metadata(),
    settings
  );

assert.equal(
  ongoing.boundariesVerified,
  true
);

assert.equal(
  ongoing.settings.leagueFinished,
  null
);

assert.equal(
  ongoing.settings.completionStatus,
  "unknown"
);

assert.equal(
  ongoing.settings.completedThroughCandidate,
  12
);

assert.equal(
  ongoing.settings.completedThroughWeek,
  null
);

assert.equal(
  ongoing.settings.completedScoringWeeksVerified,
  false
);

assert.equal(
  ongoing.settings.postseasonWeeks,
  3
);

assert.equal(
  ongoing.playoffConfiguration
    .eightTeamBracketCompatible,
  true
);

assert.deepEqual(
  ongoing.playoffConfiguration
    .expectedChampionshipRoundCounts,
  [4, 2, 1]
);

assert.equal(
  ongoing.playoffConfiguration
    .championshipVerified,
  false
);

const reportedFinished =
  validateYahooLeagueSettings(
    key,
    metadata(true),
    settings
  );

assert.equal(
  reportedFinished.settings.leagueFinished,
  true
);

assert.equal(
  reportedFinished.settings.completionStatus,
  "reported-finished"
);

assert.equal(
  reportedFinished.settings.completedThroughWeek,
  null
);

const reportedOngoing =
  validateYahooLeagueSettings(
    key,
    metadata(false),
    settings
  );

assert.equal(
  reportedOngoing.settings.completionStatus,
  "reported-in-progress"
);

const teamKeys = Array.from(
  { length: 10 },
  (_, index) => `fixture-${index + 1}`
);

function game(
  week: number,
  first: number,
  second: number,
  bracket:
    | "championship"
    | "consolation"
    | "unknown" = "championship"
): PlayoffMatchupEvidence {
  return {
    week,

    firstTeamKey: `fixture-${first}`,
    secondTeamKey: `fixture-${second}`,

    firstScore: 150,
    secondScore: 100,

    scoringFinal: true,
    bracket,

    officialWinnerTeamKey:
      `fixture-${first}`,
  };
}

const playoffFixture:
  PlayoffValidationInput = {
    playoffStartWeek: 15,
    leagueEndWeek: 17,
    numberOfPlayoffTeams: 8,
    regularSeasonTeamKeys: teamKeys,

    matchups: [
      game(15, 1, 8),
      game(15, 4, 5),
      game(15, 2, 7),
      game(15, 3, 6),

      game(16, 1, 4),
      game(16, 2, 3),

      game(17, 1, 2),

      game(15, 9, 10, "consolation"),
      game(16, 5, 8, "consolation"),
      game(16, 6, 7, "consolation"),
      game(17, 3, 4, "consolation"),
    ],
  };

const bracket =
  validateYahooPlayoffBracket(
    playoffFixture
  );

assert.equal(
  bracket.bracketEvidenceReconciled,
  true
);

assert.equal(
  bracket.championshipMatchupCount,
  7
);

assert.equal(
  bracket.consolationMatchupCount,
  4
);

assert.equal(
  bracket.championTeamKey,
  "fixture-1"
);

assert.equal(
  bracket.runnerUpTeamKey,
  "fixture-2"
);

assert.equal(
  bracket.liveYahooEvidenceVerified,
  false
);

const missingFinal =
  validateYahooPlayoffBracket({
    ...playoffFixture,

    matchups:
      playoffFixture.matchups.filter(
        matchup =>
          !(
            matchup.week === 17 &&
            matchup.bracket ===
              "championship"
          )
      ),
  });

assert.equal(
  missingFinal.bracketEvidenceReconciled,
  false
);

assert.equal(
  missingFinal.championTeamKey,
  null
);

const unknownBracket =
  validateYahooPlayoffBracket({
    ...playoffFixture,

    matchups: [
      ...playoffFixture.matchups,
      game(17, 9, 10, "unknown"),
    ],
  });

assert.equal(
  unknownBracket.bracketEvidenceReconciled,
  false
);

const missingWinner =
  validateYahooPlayoffBracket({
    ...playoffFixture,

    matchups:
      playoffFixture.matchups.map(
        matchup =>
          matchup.week === 17 &&
          matchup.bracket === "championship"
            ? {
                ...matchup,
                officialWinnerTeamKey: null,
              }
            : matchup
      ),
  });

assert.equal(
  missingWinner.championTeamKey,
  null
);

const wrongAdvancement =
  validateYahooPlayoffBracket({
    ...playoffFixture,

    matchups:
      playoffFixture.matchups.map(
        matchup =>
          matchup.week === 17 &&
          matchup.bracket === "championship"
            ? game(17, 1, 8)
            : matchup
      ),
  });

assert.equal(
  wrongAdvancement.bracketEvidenceReconciled,
  false
);

const duplicateAppearance =
  validateYahooPlayoffBracket({
    ...playoffFixture,

    matchups: [
      ...playoffFixture.matchups,
      game(17, 1, 10, "consolation"),
    ],
  });

assert.equal(
  duplicateAppearance.bracketEvidenceReconciled,
  false
);

const tiedFinal =
  validateYahooPlayoffBracket({
    ...playoffFixture,

    matchups:
      playoffFixture.matchups.map(
        matchup =>
          matchup.week === 17 &&
          matchup.bracket === "championship"
            ? {
                ...matchup,
                firstScore: 150,
                secondScore: 150,
                officialWinnerTeamKey:
                  matchup.secondTeamKey,
              }
            : matchup
      ),
  });

assert.equal(
  tiedFinal.bracketEvidenceReconciled,
  true
);

assert.equal(
  tiedFinal.championTeamKey,
  "fixture-2"
);

const budget =
  assessYahooRequestBudget();

assert.equal(
  budget.privatePreviewLimit,
  2
);

assert.equal(
  budget.existingSessionLimit,
  4
);

assert.equal(
  budget.settingsWithinPreviewBudget,
  true
);

assert.equal(
  budget.coordinatorWithinPreviewBudget,
  false
);

assert.equal(
  budget.status,
  "policy-review-required"
);

assert.equal(
  budget.maximumScoreboardWeeksWithinPreview,
  1
);

assert.equal(
  budget.fullSeasonRetrievalEnabled,
  false
);

assert.throws(() =>
  assertYahooFullSeasonBudget(17)
);

assert.throws(() =>
  assertYahooFullSeasonBudget(1)
);

assert.equal(
  bracket.databaseWrites,
  0
);

assert.equal(
  budget.yahooRequests,
  0
);

console.log(
  "PASS: Numbered-object scoring modifiers"
);

console.log(
  "PASS: Nested scoring modifier extraction"
);

console.log(
  "PASS: Negative and zero scoring values"
);

console.log(
  "PASS: Unrelated statistics excluded"
);

console.log(
  "PASS: Empty and malformed scoring protection"
);

console.log(
  "PASS: Duplicate scoring detection"
);

console.log(
  "PASS: Boolean completion flag handling"
);

console.log(
  "PASS: Missing completion flag protection"
);

console.log(
  "PASS: Eight-team playoff configuration"
);

console.log(
  "PASS: Championship bracket reconciliation"
);

console.log(
  "PASS: Consolation matchup exclusion"
);

console.log(
  "PASS: Missing winner protection"
);

console.log(
  "PASS: Invalid advancement protection"
);

console.log(
  "PASS: Duplicate postseason appearance protection"
);

console.log(
  "PASS: Official tied-game winner evidence"
);

console.log(
  "PASS: Request budget discrepancy detection"
);

console.log(
  "PASS: Full-season activation blocked"
);

console.log(
  "ALL YAHOO SETTINGS CORRECTION TESTS PASSED"
);