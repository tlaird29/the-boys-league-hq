import {
  resolveHistoricalManagers,
  type HistoricalTeamIdentity,
  type VerifiedManagerIdentity,
  type VerifiedTeamAssignment,
} from "./historical-manager-identity";

import {
  LEAGUE_START_YEAR,
  EXPECTED_MANAGER_COUNT,
} from "./league-managers";

export const MANAGER_RECONCILIATION_POLICY =
  Object.freeze({
    version: "1.0.0",
    commissionerOnly: true,
    automaticNameMatching: false,
    commissionerConfirmationRequired: true,
    historicalRetentionEnabled: false,
    liveRetrievalEnabled: false,
    publicationEnabled: false,
    includeFormerManagersInActiveRecords: false,
  });

export type HistoricalManagerSeason = {
  season: number;
  leagueKey: string;
  teams: readonly HistoricalTeamIdentity[];
};

export type ManagerSeasonMembership = {
  season: number;
  leagueKey: string;
  teamKey: string;
  teamName: string;
  verifiedBy:
    | "yahoo-guid"
    | "confirmed-team";
};

export type ReconciledManagerCareer = {
  managerId: string;
  managerName: string;
  activeManager: boolean;
  seasonsPlayed: number;
  firstSeason: number;
  latestSeason: number;
  teamHistory: ManagerSeasonMembership[];
};

export function reconcileHistoricalManagerSeasons(
  input: {
    seasons: readonly HistoricalManagerSeason[];
    identities: readonly VerifiedManagerIdentity[];
    confirmedAssignments:
      readonly VerifiedTeamAssignment[];
    expectedSeasons: readonly number[];
  }
) {
  const conflicts: string[] = [];

  const expectedSeasons = [
    ...new Set(input.expectedSeasons),
  ].sort((a, b) => a - b);

  if (
    expectedSeasons.length === 0 ||
    expectedSeasons.length !==
      input.expectedSeasons.length ||
    expectedSeasons.some(
      season =>
        !Number.isInteger(season) ||
        season < LEAGUE_START_YEAR
    )
  ) {
    throw new Error(
      "Invalid expected historical seasons."
    );
  }

  const expectedSet =
    new Set(expectedSeasons);

  const seenSeasons =
    new Set<number>();

  const seenLeagueKeys =
    new Set<string>();

  const seasonAudits: ReturnType<
    typeof resolveHistoricalManagers
  >[] = [];

  const careerMap =
    new Map<string, ReconciledManagerCareer>();

  const orderedSeasons =
    [...input.seasons].sort(
      (a, b) => a.season - b.season
    );

  for (const entry of orderedSeasons) {
    if (
      !expectedSet.has(entry.season)
    ) {
      conflicts.push(
        `Unexpected season: ${entry.season}.`
      );

      continue;
    }

    if (seenSeasons.has(entry.season)) {
      conflicts.push(
        `Duplicate season: ${entry.season}.`
      );

      continue;
    }

    seenSeasons.add(entry.season);

    if (
      !/^\d+\.l\.\d+$/.test(
        entry.leagueKey
      ) ||
      seenLeagueKeys.has(entry.leagueKey)
    ) {
      conflicts.push(
        `Invalid or reused league key in ${entry.season}.`
      );

      continue;
    }

    seenLeagueKeys.add(entry.leagueKey);

    if (
      entry.teams.some(
        team =>
          team.season !== entry.season ||
          team.leagueKey !== entry.leagueKey ||
          !team.teamKey.startsWith(
            `${entry.leagueKey}.t.`
          )
      )
    ) {
      conflicts.push(
        `Team identity mismatch in ${entry.season}.`
      );

      continue;
    }

    const audit =
      resolveHistoricalManagers(
        entry.teams,
        input.identities,
        input.confirmedAssignments,
        entry.season,
        EXPECTED_MANAGER_COUNT
      );

    seasonAudits.push(audit);

    for (const issue of audit.conflicts) {
      conflicts.push(
        `${entry.season}: ${issue}`
      );
    }

    if (!audit.verified) {
      continue;
    }

    for (const team of audit.resolved) {
      const membership:
        ManagerSeasonMembership = {
          season: entry.season,
          leagueKey: entry.leagueKey,
          teamKey: team.teamKey,
          teamName: team.teamName,
          verifiedBy: team.verifiedBy,
        };

      const previous =
        careerMap.get(team.managerId);

      if (previous) {
        previous.teamHistory.push(
          membership
        );

        previous.seasonsPlayed =
          previous.teamHistory.length;

        previous.latestSeason =
          entry.season;
      } else {
        careerMap.set(
          team.managerId,
          {
            managerId: team.managerId,
            managerName: team.managerName,
            activeManager:
              team.activeManager,
            seasonsPlayed: 1,
            firstSeason: entry.season,
            latestSeason: entry.season,
            teamHistory: [membership],
          }
        );
      }
    }
  }

  const missingSeasons =
    expectedSeasons.filter(
      season => !seenSeasons.has(season)
    );

  const unresolvedTeams =
    seasonAudits.reduce(
      (total, audit) =>
        total + audit.unresolved.length,
      0
    );

  const verifiedSeasons =
    seasonAudits
      .filter(audit => audit.verified)
      .map(audit => audit.season);

  const verified =
    conflicts.length === 0 &&
    missingSeasons.length === 0 &&
    unresolvedTeams === 0 &&
    verifiedSeasons.length ===
      expectedSeasons.length;

  const careers = verified
    ? [...careerMap.values()].sort(
        (a, b) =>
          a.managerId.localeCompare(
            b.managerId
          )
      )
    : [];

  return {
    verified,

    status: verified
      ? "verified" as const
      : "needs-review" as const,

    expectedSeasons,
    verifiedSeasons,
    missingSeasons,

    unresolvedTeams,

    conflicts: [
      ...new Set(conflicts),
    ],

    seasonAudits,

    careers,

    activeManagerCareers:
      careers.filter(
        manager => manager.activeManager
      ),

    formerManagerCareers:
      careers.filter(
        manager => !manager.activeManager
      ),

    careerAggregationReady: verified,

    historicalRetentionEnabled: false,
    liveRetrievalEnabled: false,
    publicationEnabled: false,

    yahooRequests: 0,
    databaseWrites: 0,
  };
}