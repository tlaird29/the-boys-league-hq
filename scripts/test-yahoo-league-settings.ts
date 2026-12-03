import assert from "node:assert/strict";

import {
  validateYahooLeagueSettings,
  YAHOO_SETTINGS_POLICY,
} from "../lib/yahoo-league-settings";

import {
  AUTHORIZED_YAHOO_LEAGUES,
} from "../lib/yahoo-authorized-leagues";

function fixture(
  leagueKey: string,
  season: number
) {
  const originalSeason =
    season === 2020;

  const metadata = {
    fantasy_content: {
      league: [
        {
          league_key: leagueKey,
          name: "THE BOYS",
          season: String(season),
          num_teams: 10,
          start_week: "1",

          end_week:
            originalSeason ? "16" : "17",

          current_week:
            originalSeason ? "16" : "17",

          is_finished: 1,
        },
      ],
    },
  };

  const settings = {
    fantasy_content: {
      league: [
        {
          league_key: leagueKey,
        },
        {
          settings: {
            uses_playoff: "1",

            playoff_start_week:
              originalSeason ? "14" : "15",

            num_playoff_teams: "6",

            scoring_type: "head",

            stat_modifiers: {
              stats: [
                {
                  stat_modifier: {
                    stat_id: "fixture-a",
                    value: "6",
                  },
                },
                {
                  stat_modifier: {
                    stat_id: "fixture-b",
                    value: "1",
                  },
                },
                {
                  stat_modifier: {
                    stat_id: "fixture-c",
                    value: "-2",
                  },
                },
              ],
            },
          },
        },
      ],
    },
  };

  return {
    metadata,
    settings,
  };
}

for (const league of AUTHORIZED_YAHOO_LEAGUES) {
  const input = fixture(
    league.leagueKey,
    league.season
  );

  const result =
    validateYahooLeagueSettings(
      league.leagueKey,
      input.metadata,
      input.settings
    );

  assert.equal(
    result.season,
    league.season
  );

  assert.equal(
    result.identityVerified,
    true
  );

  assert.equal(
    result.boundariesVerified,
    true
  );

  assert.equal(
    result.settings.numberOfTeams,
    10
  );

  assert.equal(
    result.settings.numberOfPlayoffTeams,
    6
  );

  assert.equal(
    result.settings.regularSeasonEndWeek,
    league.season === 2020 ? 13 : 14
  );

  assert.equal(
    result.settings.playoffStartWeek,
    league.season === 2020 ? 14 : 15
  );

  assert.equal(
    result.scoring.modifierCount,
    3
  );

  assert.equal(
    result.scoring.uniqueScoringModifiers,
    true
  );

  assert.equal(
    result.settings.championshipWeekVerified,
    false
  );

  assert.equal(
    result.settings.completedScoringWeeksVerified,
    false
  );

  assert.equal(
    result.settings.completedThroughWeek,
    null
  );

  assert.equal(
    result.scoring.scoringRulesFullyVerified,
    false
  );

  assert.equal(
    result.historicalDataWrites,
    0
  );
}

const key = "470.l.90718";

const valid = fixture(key, 2026);

assert.throws(() =>
  validateYahooLeagueSettings(
    "0.l.0",
    valid.metadata,
    valid.settings
  )
);

const wrongSeason = fixture(key, 2025);

assert.throws(() =>
  validateYahooLeagueSettings(
    key,
    wrongSeason.metadata,
    wrongSeason.settings
  )
);

const wrongSettings = fixture(
  "461.l.55902",
  2025
);

assert.throws(() =>
  validateYahooLeagueSettings(
    key,
    valid.metadata,
    wrongSettings.settings
  )
);

const missingPlayoffs =
  fixture(key, 2026);

const missingPlayoffsConfig =
  missingPlayoffs.settings
    .fantasy_content.league[1].settings!;

missingPlayoffsConfig
  .playoff_start_week = "";

const missing =
  validateYahooLeagueSettings(
    key,
    missingPlayoffs.metadata,
    missingPlayoffs.settings
  );

assert.equal(
  missing.boundariesVerified,
  false
);

assert.ok(missing.issues.length > 0);

const invalidPlayoffs =
  fixture(key, 2026);

invalidPlayoffs.settings
  .fantasy_content.league[1].settings!
  .playoff_start_week = "19";

assert.equal(
  validateYahooLeagueSettings(
    key,
    invalidPlayoffs.metadata,
    invalidPlayoffs.settings
  ).boundariesVerified,
  false
);

const wrongTeamCount =
  fixture(key, 2026);

wrongTeamCount.metadata
  .fantasy_content.league[0]
  .num_teams = 12;

assert.equal(
  validateYahooLeagueSettings(
    key,
    wrongTeamCount.metadata,
    wrongTeamCount.settings
  ).boundariesVerified,
  false
);

const wrongScoring =
  fixture(key, 2026);

wrongScoring.settings
  .fantasy_content.league[1].settings!
  .scoring_type = "roto";

assert.equal(
  validateYahooLeagueSettings(
    key,
    wrongScoring.metadata,
    wrongScoring.settings
  ).boundariesVerified,
  false
);

const duplicateScoring =
  fixture(key, 2026);

const modifiers =
  duplicateScoring.settings
    .fantasy_content.league[1].settings!
    .stat_modifiers.stats;

modifiers.push({
  stat_modifier: {
    stat_id: "fixture-a",
    value: "4",
  },
});

const duplicate =
  validateYahooLeagueSettings(
    key,
    duplicateScoring.metadata,
    duplicateScoring.settings
  );

assert.equal(
  duplicate.scoring.uniqueScoringModifiers,
  false
);

assert.equal(
  duplicate.scoring.scoringRulesFullyVerified,
  false
);

const ongoing = fixture(key, 2026);

ongoing.metadata
  .fantasy_content.league[0]
  .current_week = "13";

ongoing.metadata
  .fantasy_content.league[0]
  .is_finished = 0;

const ongoingResult =
  validateYahooLeagueSettings(
    key,
    ongoing.metadata,
    ongoing.settings
  );

assert.equal(
  ongoingResult.settings.currentWeek,
  13
);

assert.equal(
  ongoingResult.settings.leagueFinished,
  false
);

assert.equal(
  ongoingResult.settings.completedThroughWeek,
  null
);

assert.throws(() =>
  validateYahooLeagueSettings(
    key,
    valid.metadata,
    {
      fantasy_content: {
        league: [
          { league_key: key },
        ],
      },
    }
  )
);

assert.equal(
  YAHOO_SETTINGS_POLICY
    .maximumFantasyApiRequests,
  2
);

assert.equal(
  YAHOO_SETTINGS_POLICY
    .historicalRetention,
  false
);

assert.equal(
  YAHOO_SETTINGS_POLICY
    .automaticRetrieval,
  false
);

assert.equal(
  YAHOO_SETTINGS_POLICY
    .publicationEnabled,
  false
);

assert.equal(
  YAHOO_SETTINGS_POLICY
    .fullSeasonRetrievalEnabled,
  false
);

console.log(
  "PASS: All seven authorized season fixtures"
);

console.log(
  "PASS: League identity validation"
);

console.log(
  "PASS: Historical season boundaries"
);

console.log(
  "PASS: Playoff configuration validation"
);

console.log(
  "PASS: Team count validation"
);

console.log(
  "PASS: Scoring modifier extraction"
);

console.log(
  "PASS: Duplicate modifier detection"
);

console.log(
  "PASS: Incomplete season protection"
);

console.log(
  "PASS: Championship verification safeguards"
);

console.log(
  "PASS: Two-request budget"
);

console.log(
  "PASS: Historical retention disabled"
);

console.log(
  "ALL YAHOO LEAGUE SETTINGS TESTS PASSED"
);