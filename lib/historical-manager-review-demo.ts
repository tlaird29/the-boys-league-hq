import {
  ACTIVE_MANAGERS,
} from "./league-managers";

import {
  FORMER_MANAGERS,
  type VerifiedManagerIdentity,
  type VerifiedTeamAssignment,
} from "./historical-manager-identity";

import {
  reconcileHistoricalManagerSeasons,
  type HistoricalManagerSeason,
} from "./historical-manager-reconciliation";

export const MANAGER_REVIEW_POLICY =
  Object.freeze({
    version: "1.0.0",
    fictionalDataOnly: true,
    commissionerOnly: true,
    persistentConfirmationsEnabled: false,
    liveRetrievalEnabled: false,
    historicalRetentionEnabled: false,
    publicationEnabled: false,
  });

export const MANAGER_REVIEW_SCENARIOS = [
  {
    value: "valid",
    label: "Complete manager history",
  },
  {
    value: "unresolved",
    label: "Unresolved manager identity",
  },
  {
    value: "duplicate",
    label: "Duplicate manager assignment",
  },
  {
    value: "missing-season",
    label: "Missing historical season",
  },
] as const;

export type ManagerReviewScenario =
  (typeof MANAGER_REVIEW_SCENARIOS)[number]["value"];

const REGISTRY = [
  ...ACTIVE_MANAGERS.map(
    manager => ({
      id: manager.id,
      name: manager.name,
      active: true,
    })
  ),

  ...FORMER_MANAGERS.map(
    manager => ({
      id: manager.id,
      name: manager.name,
      active: false,
    })
  ),
];

export const MANAGER_REVIEW_OPTIONS =
  REGISTRY.map(
    manager => ({
      id: manager.id,
      name: manager.name,
      active: manager.active,
    })
  );

const IDENTITIES:
  VerifiedManagerIdentity[] =
    REGISTRY.map(
      (manager, index) => ({
        managerId: manager.id,
        managerName: manager.name,

        yahooGuids: [
          `fictional-review-guid-${index + 1}`,
        ],
      })
    );

const EXPECTED_SEASONS = [
  2020,
  2021,
  2022,
  2023,
  2024,
  2025,
  2026,
];

function createFictionalSeason(
  season: number
): HistoricalManagerSeason {
  const leagueKey =
    `999.l.${season}`;

  const activeIds =
    ACTIVE_MANAGERS.map(
      manager => manager.id
    );

  const managerIds: string[] =
    season === 2020
      ? [
          ...activeIds.slice(0, 9),
          FORMER_MANAGERS[0].id,
        ]
      : season === 2021
        ? [
            ...activeIds.slice(0, 9),
            FORMER_MANAGERS[1].id,
          ]
        : season === 2022
          ? [
              ...activeIds.slice(0, 9),
              FORMER_MANAGERS[2].id,
            ]
          : [...activeIds];

  const rotation =
    (season - 2020) %
    managerIds.length;

  const rotatedIds = [
    ...managerIds.slice(rotation),
    ...managerIds.slice(0, rotation),
  ];

  return {
    season,
    leagueKey,

    teams: rotatedIds.map(
      (managerId, index) => {
        const identity =
          IDENTITIES.find(
            item =>
              item.managerId ===
              managerId
          );

        if (!identity) {
          throw new Error(
            "Missing fictional identity."
          );
        }

        return {
          season,
          leagueKey,

          teamKey:
            `${leagueKey}.t.${index + 1}`,

          teamName:
            `Demo ${season} Team ${index + 1}`,

          yahooGuid:
            identity.yahooGuids[0],

          yahooNickname:
            identity.managerName,

          managerCount: 1,
        };
      }
    ),
  };
}

export function runHistoricalManagerReviewDemo(
  scenario: ManagerReviewScenario =
    "valid",

  confirmedManagerId?: string
) {
  let seasons =
    EXPECTED_SEASONS.map(
      createFictionalSeason
    );

  const confirmedAssignments:
    VerifiedTeamAssignment[] = [];

  let confirmationTarget:
    {
      season: number;
      teamKey: string;
      teamName: string;
    } | null = null;

  let confirmationRejected = false;

  if (scenario === "missing-season") {
    seasons = seasons.filter(
      entry => entry.season !== 2022
    );
  }

  if (
    scenario === "unresolved" ||
    scenario === "duplicate"
  ) {
    seasons = seasons.map(entry => {
      if (entry.season !== 2026) {
        return entry;
      }

      return {
        ...entry,

        teams: entry.teams.map(
          (team, index) => {
            if (index !== 0) {
              return team;
            }

            if (
              scenario === "duplicate"
            ) {
              return {
                ...team,

                yahooGuid:
                  entry.teams[1].yahooGuid,
              };
            }

            confirmationTarget = {
              season: entry.season,
              teamKey: team.teamKey,
              teamName: team.teamName,
            };

            return {
              ...team,
              yahooGuid: null,
            };
          }
        ),
      };
    });
  }

  const target =
    seasons
      .find(
        entry =>
          entry.season === 2026
      )
      ?.teams[0];

  if (
    scenario === "unresolved" &&
    confirmedManagerId &&
    target
  ) {
    const original =
      createFictionalSeason(2026)
        .teams[0];

    const expectedIdentity =
      IDENTITIES.find(
        identity =>
          identity.yahooGuids.some(
            guid =>
              guid === original.yahooGuid
          )
      );

    if (
      expectedIdentity?.managerId ===
      confirmedManagerId
    ) {
      confirmedAssignments.push({
        season: 2026,
        teamKey: target.teamKey,
        managerId: confirmedManagerId,
      });
    } else {
      confirmationRejected = true;
    }
  }

  const result =
    reconcileHistoricalManagerSeasons({
      seasons,
      identities: IDENTITIES,
      confirmedAssignments,
      expectedSeasons: EXPECTED_SEASONS,
    });

  const issues = [
    ...result.conflicts,

    ...result.missingSeasons.map(
      season =>
        `Missing historical season: ${season}.`
    ),

    ...(
      confirmationRejected
        ? [
            "The selected manager does not match the fictional fixture.",
          ]
        : []
    ),
  ];

  return {
    ...result,

    scenario,

    dataSource:
      "fictional-fixture" as const,

    fictionalDataOnly: true,

    confirmationTarget,

    confirmationAccepted:
      confirmedAssignments.length === 1 &&
      result.verified,

    confirmationRejected,

    issues,

    expectedSeasonCount:
      EXPECTED_SEASONS.length,

    verifiedSeasonCount:
      result.verifiedSeasons.length,

    expectedTeamAssignments:
      EXPECTED_SEASONS.length *
      ACTIVE_MANAGERS.length,

    resolvedTeamAssignments:
      result.seasonAudits.reduce(
        (total, audit) =>
          total + audit.teamsResolved,
        0
      ),

    actualHistoricalOwnershipVerified:
      false,

    productionCareerAggregationEnabled:
      false,

    persistentConfirmationsEnabled:
      false,

    historicalRetentionEnabled:
      false,

    liveRetrievalEnabled:
      false,

    publicationEnabled:
      false,

    yahooRequests: 0,
    databaseWrites: 0,
  };
}