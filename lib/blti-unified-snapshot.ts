import {
  validBltiGrade,
} from "./blti-absolute-policy";

import {
  BLTI_SPECIAL_TEAMS_POLICY,
  isBltiSpecialPosition,
} from "./blti-special-teams-policy";

import type {
  BltiUnifiedPlayer,
} from "./blti-unified-pipeline";

import type {
  BltiLineupSettings,
} from "./blti-full-lineup";

export type BltiUnifiedTeam = {
  id: string;
  name: string;
  playerIds: string[];
};

export type BltiUnifiedSnapshot = {
  snapshotId: string;
  season: number;
  leagueKey: string;
  throughWeek: number;
  calculatedAt: string;
  sourceAuthorized: boolean;
  publicationAuthorized: boolean;
  historicalCalibrationVerified: boolean;
  rosterOwnershipVerified: boolean;
  lineupSettingsVerified: boolean;
  waiverPoolVerified: boolean;
  players: BltiUnifiedPlayer[];
  teams: BltiUnifiedTeam[];
  waiverPlayerIds: string[];
  lineupSettings: BltiLineupSettings;
};

export function validateBltiUnifiedSnapshot(
  snapshot: BltiUnifiedSnapshot,
  expectedSeason: number,
  now = Date.now()
) {
  const issues: string[] = [];

  const age =
    (now - Date.parse(snapshot.calculatedAt))
    / 3600000;

  if (
    !snapshot.snapshotId.trim() ||
    !snapshot.leagueKey.trim() ||
    snapshot.season !== expectedSeason ||
    !Number.isInteger(snapshot.throughWeek) ||
    snapshot.throughWeek < 0 ||
    snapshot.throughWeek > 18 ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > 48
  ) {
    issues.push(
      "Snapshot is stale or incompatible."
    );
  }

  if (
    !snapshot.sourceAuthorized ||
    !snapshot.publicationAuthorized ||
    !snapshot.rosterOwnershipVerified ||
    !snapshot.lineupSettingsVerified
  ) {
    issues.push(
      "Required authorization or league evidence is missing."
    );
  }

  const players = new Map<
    string,
    BltiUnifiedPlayer
  >();

  for (const player of snapshot.players) {
    if (
      !player.id.trim() ||
      !player.name.trim() ||
      players.has(player.id) ||
      player.season !== snapshot.season ||
      ![
        "QB", "RB", "WR",
        "TE", "K", "DEF",
      ].includes(player.position) ||
      (
        player.grade !== null &&
        !validBltiGrade(player.grade)
      ) ||
      (
        player.projectedPointsPerGame !== null &&
        (
          !Number.isFinite(
            player.projectedPointsPerGame
          ) ||
          player.projectedPointsPerGame < 0
        )
      )
    ) {
      issues.push(
        "Invalid or duplicate player."
      );
      continue;
    }

    if (
      isBltiSpecialPosition(player.position) &&
      player.grade !== null &&
      player.grade >
        BLTI_SPECIAL_TEAMS_POLICY
          .maximumGrade[player.position]
    ) {
      issues.push(
        "Special teams valuation exceeds policy."
      );
    }

    players.set(player.id, player);
  }

  const rostered = new Set<string>();
  const teamIds = new Set<string>();

  if (snapshot.teams.length !== 10) {
    issues.push(
      "Expected ten verified league teams."
    );
  }

  for (const team of snapshot.teams) {
    if (
      !team.id.trim() ||
      !team.name.trim() ||
      teamIds.has(team.id) ||
      team.playerIds.length === 0
    ) {
      issues.push(
        "Invalid league team."
      );
    }

    teamIds.add(team.id);

    for (const id of team.playerIds) {
      if (
        rostered.has(id) ||
        !players.has(id)
      ) {
        issues.push(
          "Invalid or overlapping roster ownership."
        );
      }

      rostered.add(id);
    }
  }

  // Waiver information is optional and cannot
  // influence trade package calculations.
  // If declared verified, its integrity must
  // still be checked.

  if (snapshot.waiverPoolVerified) {
    const waivers = new Set<string>();

    for (const id of snapshot.waiverPlayerIds) {
      if (
        waivers.has(id) ||
        rostered.has(id) ||
        !players.has(id)
      ) {
        issues.push(
          "Invalid waiver player identity."
        );
      }

      waivers.add(id);
    }
  }

  const slots = [
    "QB", "RB", "WR", "TE",
    "K", "DEF", "FLEX",
  ] as const;

  if (
    slots.some(
      slot =>
        !Number.isInteger(
          snapshot.lineupSettings[slot]
        ) ||
        snapshot.lineupSettings[slot] < 0 ||
        snapshot.lineupSettings[slot] > 10
    ) ||
    slots.reduce(
      (sum, slot) =>
        sum + snapshot.lineupSettings[slot],
      0
    ) > 30
  ) {
    issues.push(
      "Invalid league lineup settings."
    );
  }

  if (
    !snapshot.players.some(
      player =>
        validBltiGrade(player.grade) &&
        player.confidence !== "unavailable"
    )
  ) {
    issues.push(
      "No usable current-season valuations."
    );
  }

  return {
    valid: issues.length === 0,
    issues: [...new Set(issues)],
    officialRulingsEnabled: false,
  };
}