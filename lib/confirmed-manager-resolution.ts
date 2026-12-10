
import {
  confirmedSeasonManagers,
} from "./confirmed-manager-history";

export type HistoricalTeamIdentity = {
  season: number;
  teamKey: string;
  teamName: string;
  managerNickname?: string | null;
  managerGuid?: string | null;
};

export type VerifiedManagerGuid = {
  guid: string;
  managerName: string;
};

export type ManagerIdentityResolution = {
  status:
    | "verified"
    | "candidate"
    | "unresolved"
    | "conflict";

  managerName: string | null;

  evidence:
    | "verified-guid"
    | "confirmed-alias"
    | "confirmed-hidden-2020"
    | "none";

  reason: string;
};

function normalize(
  value: string | null | undefined
): string {

  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function resolveConfirmedManager(
  team: HistoricalTeamIdentity,
  verifiedGuids:
    readonly VerifiedManagerGuid[] = []
): ManagerIdentityResolution {

  const eligible =
    confirmedSeasonManagers(team.season);

  function unresolved(
    reason: string,
    status: "unresolved" | "conflict" =
      "unresolved"
  ): ManagerIdentityResolution {

    return {
      status,
      managerName: null,
      evidence: "none",
      reason,
    };
  }

  if (eligible.length !== 10) {
    return unresolved(
      "Season membership requires confirmation."
    );
  }

  if (!team.teamKey.trim()) {
    return unresolved(
      "Team identity is missing."
    );
  }

  const nickname =
    normalize(team.managerNickname);

  const hidden2020 =
    team.season === 2020 &&
    nickname === "--hidden--";

  const candidates = eligible.filter(
    manager =>

      hidden2020
        ? manager.name === "John Villareal"

        : Boolean(nickname) &&
          [
            manager.name,
            ...manager.aliases,
          ].some(
            alias =>
              normalize(alias) === nickname
          )
  );

  if (candidates.length > 1) {
    return unresolved(
      "Multiple alias matches.",
      "conflict"
    );
  }

  const guid =
    team.managerGuid?.trim();

  const guidMatches = guid
    ? [
        ...new Set(
          verifiedGuids
            .filter(
              entry => entry.guid === guid
            )
            .map(
              entry => entry.managerName
            )
        ),
      ]
    : [];

  if (guidMatches.length > 1) {
    return unresolved(
      "GUID has conflicting manager assignments.",
      "conflict"
    );
  }

  if (guidMatches.length === 1) {

    const managerName =
      guidMatches[0];

    if (
      !eligible.some(
        manager =>
          manager.name === managerName
      )
    ) {
      return unresolved(
        "GUID owner was not a member in this season.",
        "conflict"
      );
    }

    if (
      candidates.length === 1 &&
      candidates[0].name !== managerName
    ) {
      return unresolved(
        "Verified GUID conflicts with confirmed alias.",
        "conflict"
      );
    }

    return {
      status: "verified",
      managerName,
      evidence: "verified-guid",
      reason:
        "Verified GUID matches confirmed season membership.",
    };
  }

  if (candidates.length === 1) {

    return {
      status: "candidate",
      managerName: candidates[0].name,

      evidence:
        hidden2020
          ? "confirmed-hidden-2020"
          : "confirmed-alias",

      reason:
        "Confirmed alias candidate requires actual team ownership verification.",
    };
  }

  return unresolved(
    "No confirmed identity match."
  );
}

export function reconcileConfirmedSeason(
  season: number,
  teams: readonly HistoricalTeamIdentity[],
  verifiedGuids:
    readonly VerifiedManagerGuid[] = []
) {

  const expected =
    confirmedSeasonManagers(season);

  const issues: string[] = [];

  if (
    expected.length !== 10 ||
    teams.length !== expected.length
  ) {
    issues.push(
      "Season does not contain ten confirmed team memberships."
    );
  }

  const teamKeys = new Set<string>();
  const managerNames = new Set<string>();

  const assignments = teams.map(team => {

    if (team.season !== season) {
      issues.push(
        `Incorrect season: ${team.teamKey}`
      );
    }

    if (teamKeys.has(team.teamKey)) {
      issues.push(
        `Duplicate team: ${team.teamKey}`
      );
    }

    teamKeys.add(team.teamKey);

    const resolution =
      resolveConfirmedManager(
        team,
        verifiedGuids
      );

    if (resolution.managerName) {

      if (
        managerNames.has(
          resolution.managerName
        )
      ) {
        issues.push(
          `Duplicate manager: ${resolution.managerName}`
        );
      }

      managerNames.add(
        resolution.managerName
      );
    }

    if (
      resolution.status !== "verified"
    ) {
      issues.push(
        `${team.teamKey}: ${resolution.reason}`
      );
    }

    return {
      teamKey: team.teamKey,
      teamName: team.teamName,
      ...resolution,
    };
  });

  for (const manager of expected) {

    if (!managerNames.has(manager.name)) {
      issues.push(
        `Missing manager: ${manager.name}`
      );
    }
  }

  return {
    season,
    assignments,
    issues,

    expectedMemberships:
      expected.length,

    verifiedMemberships:
      assignments.filter(
        item => item.status === "verified"
      ).length,

    verified:
      issues.length === 0 &&
      assignments.length === 10 &&
      assignments.every(
        item => item.status === "verified"
      ),
  };
}
