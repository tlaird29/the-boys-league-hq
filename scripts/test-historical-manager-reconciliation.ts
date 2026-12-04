import assert from "node:assert/strict";

import {
  ACTIVE_MANAGERS,
} from "../lib/league-managers";

import {
  FORMER_MANAGERS,
  type HistoricalTeamIdentity,
  type VerifiedManagerIdentity,
} from "../lib/historical-manager-identity";

import {
  reconcileHistoricalManagerSeasons,
  MANAGER_RECONCILIATION_POLICY,
  type HistoricalManagerSeason,
} from "../lib/historical-manager-reconciliation";

const registry = [
  ...ACTIVE_MANAGERS,
  ...FORMER_MANAGERS,
];

const identities:
  VerifiedManagerIdentity[] =
    registry.map(
      (manager, index) => ({
        managerId: manager.id,
        managerName: manager.name,
        yahooGuids: [
          `fictional-guid-${index + 1}`,
        ],
      })
    );

function createSeason(
  season: number,
  managerIds: readonly string[]
): HistoricalManagerSeason {
  const leagueKey =
    `999.l.${season}`;

  const teams:
    HistoricalTeamIdentity[] =
      managerIds.map(
        (managerId, index) => {
          const identity =
            identities.find(
              item =>
                item.managerId ===
                managerId
            );

          assert.ok(identity);

          return {
            season,
            leagueKey,

            teamKey:
              `${leagueKey}.t.${index + 1}`,

            teamName:
              `Fictional ${season} Team ${index + 1}`,

            yahooGuid:
              identity.yahooGuids[0],

            yahooNickname:
              `Fictional Nickname ${index + 1}`,

            managerCount: 1,
          };
        }
      );

  return {
    season,
    leagueKey,
    teams,
  };
}

const currentIds =
  ACTIVE_MANAGERS.map(
    manager => manager.id
  );

const historicalIds = [
  ...currentIds.slice(0, 9),
  FORMER_MANAGERS[0].id,
];

const season2020 =
  createSeason(
    2020,
    historicalIds
  );

const season2021 =
  createSeason(
    2021,
    [...currentIds].reverse()
  );

const baseInput = {
  seasons: [
    season2020,
    season2021,
  ],

  identities,

  confirmedAssignments: [],

  expectedSeasons: [
    2020,
    2021,
  ],
};

const valid =
  reconcileHistoricalManagerSeasons(
    baseInput
  );

assert.equal(valid.verified, true);

assert.equal(
  valid.careerAggregationReady,
  true
);

assert.equal(
  valid.careers.length,
  11
);

assert.equal(
  valid.activeManagerCareers.length,
  10
);

assert.equal(
  valid.formerManagerCareers.length,
  1
);

assert.deepEqual(
  valid.verifiedSeasons,
  [2020, 2021]
);

const returningManager =
  valid.careers.find(
    manager =>
      manager.managerId === currentIds[0]
  );

assert.ok(returningManager);

assert.equal(
  returningManager.seasonsPlayed,
  2
);

assert.equal(
  returningManager.firstSeason,
  2020
);

assert.equal(
  returningManager.latestSeason,
  2021
);

assert.notEqual(
  returningManager.teamHistory[0].teamName,
  returningManager.teamHistory[1].teamName
);

assert.notEqual(
  returningManager.teamHistory[0].teamKey,
  returningManager.teamHistory[1].teamKey
);

console.log(
  "PASS: Cross-season identity survives team name and team key changes"
);

const former =
  valid.formerManagerCareers[0];

assert.equal(
  former.managerId,
  FORMER_MANAGERS[0].id
);

assert.equal(
  former.seasonsPlayed,
  1
);

assert.equal(
  former.activeManager,
  false
);

assert.ok(
  !valid.activeManagerCareers.some(
    manager =>
      manager.managerId ===
      former.managerId
  )
);

console.log(
  "PASS: Former manager separated from active careers"
);

function assertRejected(
  result: ReturnType<
    typeof reconcileHistoricalManagerSeasons
  >
) {
  assert.equal(result.verified, false);

  assert.equal(
    result.careerAggregationReady,
    false
  );

  assert.equal(result.careers.length, 0);

  assert.equal(
    result.activeManagerCareers.length,
    0
  );

  assert.equal(
    result.formerManagerCareers.length,
    0
  );
}

const missing =
  reconcileHistoricalManagerSeasons({
    ...baseInput,
    seasons: [season2020],
  });

assertRejected(missing);

assert.deepEqual(
  missing.missingSeasons,
  [2021]
);

console.log(
  "PASS: Missing historical season blocks aggregation"
);

const duplicate =
  reconcileHistoricalManagerSeasons({
    ...baseInput,

    seasons: [
      season2020,
      season2020,
      season2021,
    ],
  });

assertRejected(duplicate);

assert.ok(
  duplicate.conflicts.some(
    issue =>
      issue.includes("Duplicate season")
  )
);

console.log(
  "PASS: Duplicate historical season rejected"
);

const duplicateManagerSeason = {
  ...season2021,

  teams: season2021.teams.map(
    (team, index) =>
      index === 1
        ? {
            ...team,
            yahooGuid:
              season2021.teams[0].yahooGuid,
          }
        : team
  ),
};

const duplicateManager =
  reconcileHistoricalManagerSeasons({
    ...baseInput,

    seasons: [
      season2020,
      duplicateManagerSeason,
    ],
  });

assertRejected(duplicateManager);

assert.ok(
  duplicateManager.conflicts.some(
    issue =>
      issue.includes(
        "multiple teams"
      )
  )
);

console.log(
  "PASS: Manager cannot own two teams in one season"
);

const firstTeam =
  season2021.teams[0];

const firstManagerId =
  [...currentIds].reverse()[0];

const firstManager =
  ACTIVE_MANAGERS.find(
    manager =>
      manager.id === firstManagerId
  );

assert.ok(firstManager);

const ambiguousSeason = {
  ...season2021,

  teams: season2021.teams.map(
    (team, index) =>
      index === 0
        ? {
            ...team,
            yahooGuid: null,
            yahooNickname:
              firstManager.name,
          }
        : team
  ),
};

const ambiguous =
  reconcileHistoricalManagerSeasons({
    ...baseInput,

    seasons: [
      season2020,
      ambiguousSeason,
    ],
  });

assertRejected(ambiguous);

assert.equal(
  ambiguous.unresolvedTeams,
  1
);

const ambiguousAudit =
  ambiguous.seasonAudits.find(
    audit => audit.season === 2021
  );

assert.ok(ambiguousAudit);

assert.equal(
  ambiguousAudit.unresolved[0]
    .suggestedManagerId,
  firstManagerId
);

console.log(
  "PASS: Exact nickname is a suggestion, not verified identity"
);

const confirmed =
  reconcileHistoricalManagerSeasons({
    ...baseInput,

    seasons: [
      season2020,
      ambiguousSeason,
    ],

    confirmedAssignments: [
      {
        season: 2021,
        teamKey: firstTeam.teamKey,
        managerId: firstManagerId,
      },
    ],
  });

assert.equal(
  confirmed.verified,
  true
);

const confirmedCareer =
  confirmed.careers.find(
    manager =>
      manager.managerId ===
      firstManagerId
  );

assert.ok(confirmedCareer);

assert.equal(
  confirmedCareer.teamHistory.find(
    membership =>
      membership.season === 2021
  )?.verifiedBy,

  "confirmed-team"
);

console.log(
  "PASS: Commissioner confirmation resolves ambiguous identity"
);

const conflictingConfirmation =
  reconcileHistoricalManagerSeasons({
    ...baseInput,

    confirmedAssignments: [
      {
        season: 2021,
        teamKey: firstTeam.teamKey,
        managerId: currentIds[0],
      },
    ],
  });

assertRejected(
  conflictingConfirmation
);

console.log(
  "PASS: Conflicting confirmation rejected"
);

const conflictingGuids =
  reconcileHistoricalManagerSeasons({
    ...baseInput,

    identities: [
      ...identities,
      {
        managerId:
          ACTIVE_MANAGERS[1].id,

        managerName:
          ACTIVE_MANAGERS[1].name,

        yahooGuids: [
          identities[0].yahooGuids[0],
        ],
      },
    ],
  });

assertRejected(conflictingGuids);

console.log(
  "PASS: Shared manager identifier conflict rejected"
);

const wrongLeagueSeason = {
  ...season2021,

  teams: season2021.teams.map(
    (team, index) =>
      index === 0
        ? {
            ...team,
            leagueKey: "999.l.888",
          }
        : team
  ),
};

const wrongLeague =
  reconcileHistoricalManagerSeasons({
    ...baseInput,

    seasons: [
      season2020,
      wrongLeagueSeason,
    ],
  });

assertRejected(wrongLeague);

console.log(
  "PASS: Cross-league identity contamination rejected"
);

assert.equal(
  valid.yahooRequests,
  0
);

assert.equal(
  valid.databaseWrites,
  0
);

assert.equal(
  valid.historicalRetentionEnabled,
  false
);

assert.equal(
  valid.liveRetrievalEnabled,
  false
);

assert.equal(
  valid.publicationEnabled,
  false
);

assert.equal(
  MANAGER_RECONCILIATION_POLICY
    .automaticNameMatching,
  false
);

assert.equal(
  MANAGER_RECONCILIATION_POLICY
    .includeFormerManagersInActiveRecords,
  false
);

console.log(
  "PASS: Existing authorization restrictions preserved"
);

console.log(
  "ALL HISTORICAL MANAGER RECONCILIATION TESTS PASSED"
);