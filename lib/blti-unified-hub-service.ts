
import {
  validateBltiUnifiedSnapshot,
  type BltiUnifiedSnapshot,
} from "./blti-unified-snapshot";

import {
  evaluateBltiUnifiedTrade,
} from "./blti-unified-trade-engine";

import {
  suggestBltiUnifiedTrades,
} from "./blti-unified-trade-suggestions";

export type BltiHubTradeRequest = {
  snapshotId: string;
  teamA: string;
  teamB: string;
  a: string[];
  b: string[];
};

export function validBltiHubTradeRequest(
  value: unknown
): value is BltiHubTradeRequest {
  if (
    !value ||
    typeof value !== "object"
  ) {
    return false;
  }

  const row =
    value as Record<string, unknown>;

  const validId = (
    id: unknown
  ): id is string =>
    typeof id === "string" &&
    id.trim().length > 0 &&
    id.length <= 200;

  const validPackage = (
    ids: unknown
  ): ids is string[] =>
    Array.isArray(ids) &&
    ids.length >= 1 &&
    ids.length <= 3 &&
    ids.every(validId) &&
    new Set(ids).size === ids.length;

  return (
    validId(row.snapshotId) &&
    validId(row.teamA) &&
    validId(row.teamB) &&
    row.teamA !== row.teamB &&
    validPackage(row.a) &&
    validPackage(row.b)
  );
}

export function evaluateBltiHubTrade(
  snapshot: BltiUnifiedSnapshot,
  request: BltiHubTradeRequest,
  expectedSeason: number,
  now = Date.now()
) {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    assessment: null,
    suggestions: [],
    officialRuling: null,
    officialRulingsEnabled: false,
  });

  const validation =
    validateBltiUnifiedSnapshot(
      snapshot,
      expectedSeason,
      now
    );

  if (!validation.valid) {
    return unavailable(
      validation.issues.join(" ")
    );
  }

  if (
    !validBltiHubTradeRequest(request) ||
    request.snapshotId !==
      snapshot.snapshotId
  ) {
    return unavailable(
      "Trade request or valuation snapshot is invalid."
    );
  }

  const teamA =
    snapshot.teams.find(
      team => team.id === request.teamA
    );

  const teamB =
    snapshot.teams.find(
      team => team.id === request.teamB
    );

  if (!teamA || !teamB) {
    return unavailable(
      "Selected league teams are unavailable."
    );
  }

  const input = {
    season: snapshot.season,

    snapshotId: snapshot.snapshotId,

    calculatedAt: snapshot.calculatedAt,

    players: snapshot.players,

    rosterA: teamA.playerIds,

    rosterB: teamB.playerIds,

    allRosteredPlayerIds:
      snapshot.teams.flatMap(
        team => team.playerIds
      ),

    rosterOwnershipVerified:
      snapshot.rosterOwnershipVerified,

    lineupSettings:
      snapshot.lineupSettings,

    lineupSettingsVerified:
      snapshot.lineupSettingsVerified,

    waiverPlayerIds:
      snapshot.waiverPlayerIds,

    waiverPoolVerified:
      snapshot.waiverPoolVerified,

    trade: {
      a: request.a,
      b: request.b,
    },

    now,
  };

  const result =
    evaluateBltiUnifiedTrade(input);

  return {
    ...result,

    suggestions:
      result.status === "calculated"
        ? suggestBltiUnifiedTrades(
            input,
            3
          )
        : [],

    historicalCalibrationVerified:
      snapshot.historicalCalibrationVerified,

    officialRulingsEnabled: false,
  };
}
