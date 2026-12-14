
import {
  createHash,
} from "node:crypto";

import type {
  ProprietaryCatalog,
} from "./blti-proprietary-catalog";

import {
  validateCurrentBltiCatalog,
} from "./blti-current-catalog-validation";

import {
  buildBltiRosterSelection,
  type BltiVerifiedRoster,
} from "./blti-roster-selection";

import {
  evaluateCurrentBltiTrade,
  type CurrentBltiTradeRequest,
} from "./blti-current-trade-evaluation";

export type CurrentBltiHubInput = {
  catalog: ProprietaryCatalog;
  expectedSeason: number;
  rosters: readonly BltiVerifiedRoster[];
  publicationAuthorized: boolean;
  now?: number;
};

export function prepareCurrentBltiHub(
  input: CurrentBltiHubInput
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    snapshotId: null,
    teams: [],
    officialRulingsEnabled: false,
  });

  if (
    input.publicationAuthorized !== true
  ) {
    return unavailable(
      "League roster publication is not authorized."
    );
  }

  const validation =
    validateCurrentBltiCatalog(
      input.catalog,
      input.expectedSeason,
      input.now
    );

  if (!validation.valid) {
    return unavailable(
      validation.errors.join(" ")
    );
  }

  const teams = [];

  for (const roster of input.rosters) {
    const selection =
      buildBltiRosterSelection({
        catalog: input.catalog,
        rosters: input.rosters,
        teamId: roster.teamId,
        now: input.now,
      });

    if (selection.status !== "ready") {
      return unavailable(
        selection.reason
      );
    }

    teams.push({
      teamId: roster.teamId,
      players: selection.players,
      unresolvedPlayerIds:
        selection.unresolvedPlayerIds,
    });
  }

  if (teams.length !== 10) {
    return unavailable(
      "Ten verified teams required."
    );
  }

  const fingerprint = {
    season: input.catalog.season,

    calculatedAt:
      input.catalog.calculatedAt,

    players: input.catalog.players.map(
      player => [
        player.id,
        player.season,
        player.grade,
      ]
    ).sort(
      (a, b) =>
        String(a[0]).localeCompare(
          String(b[0])
        )
    ),

    rosters: input.rosters.map(
      roster => ({
        teamId: roster.teamId,
        retrievedAt: roster.retrievedAt,
        playerIds:
          [...roster.playerIds].sort(),
      })
    ).sort(
      (a, b) =>
        a.teamId.localeCompare(b.teamId)
    ),
  };

  const snapshotId =
    createHash("sha256")
      .update(JSON.stringify(fingerprint))
      .digest("hex");

  return {
    status: "ready" as const,
    reason: null,
    snapshotId,
    season: input.catalog.season,
    calculatedAt:
      input.catalog.calculatedAt,
    teams,
    maximumTradeGap: 25,
    maximumPlayersPerSide: 3,
    previousSeasonGradesAllowed: false,
    historicalCalibrationVerified: false,
    officialRulingsEnabled: false,
  };
}

export function evaluateCurrentBltiHubTrade(
  input: CurrentBltiHubInput,
  request: CurrentBltiTradeRequest & {
    snapshotId: string;
  }
) {
  const prepared =
    prepareCurrentBltiHub(input);

  if (prepared.status !== "ready") {
    return {
      status: "unavailable" as const,
      reason: prepared.reason,
      assessment: null,
      officialRulingsEnabled: false,
    };
  }

  if (
    request.snapshotId !==
      prepared.snapshotId
  ) {
    return {
      status: "unavailable" as const,
      reason:
        "Player valuations or rosters have changed. Reload the Trade Hub.",
      assessment: null,
      officialRulingsEnabled: false,
    };
  }

  return evaluateCurrentBltiTrade({
    catalog: input.catalog,
    expectedSeason: input.expectedSeason,
    rosters: input.rosters,
    trade: request,
    now: input.now,
  });
}
