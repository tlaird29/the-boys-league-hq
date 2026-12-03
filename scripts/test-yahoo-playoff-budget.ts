import assert from "node:assert/strict";

import {
  evaluateOfficialPlayoffEvidence,
  type OfficialPostseasonMatchup,
  type OfficialPlayoffEvidenceInput,
} from "../lib/yahoo-official-playoff-evidence";

import {
  createYahooRequestBudget,
  YAHOO_CENTRAL_BUDGET_POLICY,
} from "../lib/yahoo-request-budget";

const leagueKey = "999.l.999";

const teams = Array.from(
  { length: 10 },
  (_, index) =>
    `${leagueKey}.t.${index + 1}`
);

function game(
  week: number,
  first: number,
  second: number,
  bracket:
    | "championship"
    | "consolation"
    | "unknown" = "championship"
): OfficialPostseasonMatchup {
  return {
    week,
    leagueKey,

    teamKeys: [
      teams[first - 1],
      teams[second - 1],
    ],

    scores: [150, 100],
    completed: true,
    bracket,

    officialWinnerTeamKey:
      teams[first - 1],
  };
}

const matchups = [
  game(15, 1, 8),
  game(15, 2, 7),
  game(15, 3, 6),
  game(15, 4, 5),

  game(15, 9, 10, "consolation"),

  game(16, 1, 4),
  game(16, 2, 3),

  game(16, 5, 8, "consolation"),
  game(16, 6, 7, "consolation"),

  game(17, 1, 2),

  game(17, 3, 4, "consolation"),
];

const fixture: OfficialPlayoffEvidenceInput = {
  leagueKey,
  leagueIdentityVerified: true,
  playoffStartWeek: 15,
  leagueEndWeek: 17,
  numberOfPlayoffTeams: 8,
  regularSeasonTeamKeys: teams,
  completedWeeks: [15, 16, 17],
  matchups,
};

const valid =
  evaluateOfficialPlayoffEvidence(fixture);

assert.equal(
  valid.evidenceReconciled,
  true
);

assert.equal(
  valid.championTeamKey,
  teams[0]
);

assert.equal(
  valid.runnerUpTeamKey,
  teams[1]
);

assert.equal(
  valid.championshipWeek,
  17
);

assert.equal(
  valid.championshipMatchupCount,
  7
);

assert.equal(
  valid.consolationMatchupCount,
  4
);

assert.equal(
  valid.liveYahooEvidenceVerified,
  false
);

function expectInvalid(
  overrides: Partial<OfficialPlayoffEvidenceInput>
) {
  const result =
    evaluateOfficialPlayoffEvidence({
      ...fixture,
      ...overrides,
    });

  assert.equal(
    result.evidenceReconciled,
    false
  );

  assert.equal(
    result.championTeamKey,
    null
  );

  assert.equal(
    result.runnerUpTeamKey,
    null
  );

  assert.equal(
    result.championshipWeek,
    null
  );

  assert.ok(result.issues.length > 0);
}

expectInvalid({
  leagueIdentityVerified: false,
});

expectInvalid({
  completedWeeks: [15, 16],
});

expectInvalid({
  completedWeeks: [15, 16, 17, 17],
});

expectInvalid({
  numberOfPlayoffTeams: 6,
});

expectInvalid({
  matchups: matchups.slice(0, 9),
});

expectInvalid({
  matchups: [
    ...matchups,
    matchups[0],
  ],
});

expectInvalid({
  matchups: matchups.map(
    (matchup, index) =>
      index === 0
        ? {
            ...matchup,
            completed: false,
          }
        : matchup
  ),
});

expectInvalid({
  matchups: matchups.map(
    (matchup, index) =>
      index === 0
        ? {
            ...matchup,
            bracket: "unknown",
          }
        : matchup
  ),
});

expectInvalid({
  matchups: matchups.map(
    (matchup, index) =>
      index === 0
        ? {
            ...matchup,
            officialWinnerTeamKey: null,
          }
        : matchup
  ),
});

expectInvalid({
  matchups: matchups.map(
    (matchup, index) =>
      index === 0
        ? {
            ...matchup,
            officialWinnerTeamKey: teams[7],
          }
        : matchup
  ),
});

expectInvalid({
  matchups: matchups.map(
    (matchup, index) =>
      index === 0
        ? {
            ...matchup,
            leagueKey: "wrong-league",
          }
        : matchup
  ),
});

expectInvalid({
  matchups: matchups.map(
    (matchup, index) =>
      index === 5
        ? game(16, 8, 4)
        : matchup
  ),
});

const tiedFinal =
  evaluateOfficialPlayoffEvidence({
    ...fixture,

    matchups: matchups.map(
      matchup =>
        matchup.week === 17 &&
        matchup.bracket === "championship"
          ? {
              ...matchup,
              scores: [125, 125],
            }
          : matchup
    ),
  });

assert.equal(
  tiedFinal.evidenceReconciled,
  true
);

assert.equal(
  tiedFinal.championTeamKey,
  teams[0]
);

console.log(
  "PASS: Championship and consolation separation"
);

console.log(
  "PASS: Official winner and advancement evidence"
);

console.log(
  "PASS: Incomplete and conflicting evidence rejected"
);

console.log(
  "PASS: Official tied-matchup winner accepted"
);

// Request budget tests.
// No network transport is used.

const authorizedKey = "470.l.90718";

const now = new Date(
  "2026-12-03T18:00:00Z"
);

const metadata =
  `league/${authorizedKey}`;

const settings =
  `${metadata}/settings`;

const scoreboard = (week: number) =>
  `${metadata}/scoreboard;week=${week}`;

const settingsBudget =
  createYahooRequestBudget({
    mode: "league-settings",
    leagueKey: authorizedKey,
    now,
  });

assert.throws(() =>
  settingsBudget.begin(settings, 0)
);

settingsBudget.begin(metadata, 0);

assert.throws(() =>
  settingsBudget.begin(settings, 0)
);

settingsBudget.complete(
  metadata,
  true,
  100
);

assert.throws(() =>
  settingsBudget.begin(settings, 599)
);

settingsBudget.begin(settings, 600);

settingsBudget.complete(
  settings,
  true,
  700
);

assert.equal(
  settingsBudget.status().requestCount,
  2
);

assert.equal(
  settingsBudget.status()
    .allPlannedRequestsCompleted,
  true
);

assert.throws(() =>
  settingsBudget.begin(settings, 1200)
);

settingsBudget.close();

assert.throws(() =>
  settingsBudget.begin(metadata, 1500)
);

const single =
  createYahooRequestBudget({
    mode: "single-week",
    leagueKey: authorizedKey,
    weeks: [12],
    now,
  });

single.begin(metadata, 0);
single.complete(metadata, true, 100);

single.begin(scoreboard(12), 600);
single.complete(
  scoreboard(12),
  true,
  700
);

assert.equal(
  single.status().requestCount,
  2
);

assert.equal(
  single.status().budgetRespected,
  true
);

const multi =
  createYahooRequestBudget({
    mode: "multiweek",
    leagueKey: authorizedKey,
    weeks: [10, 11, 12],
    now,
  });

multi.begin(metadata, 0);
multi.complete(metadata, true, 100);

let timestamp = 600;

for (const week of [10, 11, 12]) {
  multi.begin(
    scoreboard(week),
    timestamp
  );

  multi.complete(
    scoreboard(week),
    true,
    timestamp + 100
  );

  timestamp += 600;
}

assert.equal(
  multi.status().requestCount,
  4
);

assert.equal(
  multi.status()
    .allPlannedRequestsCompleted,
  true
);

assert.throws(() =>
  multi.begin(
    scoreboard(13),
    timestamp
  )
);

const failing =
  createYahooRequestBudget({
    mode: "multiweek",
    leagueKey: authorizedKey,
    weeks: [10, 11],
    now,
  });

failing.begin(metadata, 0);
failing.complete(metadata, true, 100);

failing.begin(scoreboard(10), 600);

failing.complete(
  scoreboard(10),
  false,
  700
);

assert.equal(
  failing.status().stopped,
  true
);

assert.throws(() =>
  failing.begin(
    scoreboard(11),
    1200
  )
);

assert.throws(() =>
  failing.begin(
    scoreboard(10),
    1200
  )
);

for (const weeks of [
  [],
  [1, 1],
  [1, 2, 3, 4],
  [0],
  [19],
  [1.5],
]) {
  assert.throws(() =>
    createYahooRequestBudget({
      mode: "multiweek",
      leagueKey: authorizedKey,
      weeks,
      now,
    })
  );
}

for (const mode of [
  "full-season",
  "automatic-import",
] as const) {
  assert.throws(() =>
    createYahooRequestBudget({
      mode,
      leagueKey: authorizedKey,
      weeks: [1],
      now,
    })
  );
}

assert.throws(() =>
  createYahooRequestBudget({
    mode: "single-week",
    leagueKey: "unauthorized",
    weeks: [1],
    now,
  })
);

assert.throws(() =>
  createYahooRequestBudget({
    mode: "single-week",
    leagueKey: authorizedKey,
    weeks: [1],
    now: new Date("2026-11-30"),
  })
);

assert.equal(
  YAHOO_CENTRAL_BUDGET_POLICY
    .fullSeasonEnabled,
  false
);

assert.equal(
  YAHOO_CENTRAL_BUDGET_POLICY
    .automaticRetries,
  false
);

assert.equal(
  YAHOO_CENTRAL_BUDGET_POLICY
    .historicalRetention,
  false
);

assert.equal(
  multi.status().databaseWrites,
  0
);

console.log(
  "PASS: Settings budget limited to two requests"
);

console.log(
  "PASS: Single-week budget limited to two requests"
);

console.log(
  "PASS: Multiweek budget limited to four requests"
);

console.log(
  "PASS: Request interval enforced"
);

console.log(
  "PASS: Concurrent and duplicate requests rejected"
);

console.log(
  "PASS: Failed requests stop the session"
);

console.log(
  "PASS: Full-season and automatic imports blocked"
);

console.log(
  "PASS: Unauthorized leagues rejected"
);

console.log(
  "ALL PLAYOFF EVIDENCE AND BUDGET TESTS PASSED"
);