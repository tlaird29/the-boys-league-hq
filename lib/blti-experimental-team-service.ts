import "server-only";

import {
  readBltiValuationSnapshot,
} from "./blti-valuation-snapshot-reader";

import {
  loadExperimentalBltiCatalog,
} from "./blti-experimental-valuation-service";

import {
  evaluateExperimentalTeamTrade,
  type ExperimentalTeam,
} from "./blti-experimental-team-trade";

import {
  recommendExperimentalTrades,
} from "./blti-experimental-trade-recommendations";

import type {
  WebsiteTradePlayer,
} from "./blti-website-trade";

type TeamTradeRequest = {
  teamA: ExperimentalTeam;
  teamB: ExperimentalTeam;
  a: string[];
  b: string[];
};

function validIds(
  value: unknown,
  maximum: number
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= maximum &&
    value.every(id =>
      typeof id === "string" &&
      id.trim().length > 0 &&
      id.length <= 100
    ) &&
    new Set(value).size === value.length
  );
}

function validTeam(
  value: unknown
): value is ExperimentalTeam {
  if (
    !value ||
    typeof value !== "object"
  ) {
    return false;
  }

  const team =
    value as Record<string, unknown>;

  return (
    typeof team.id === "string" &&
    team.id.trim().length > 0 &&
    team.id.length <= 100 &&
    typeof team.name === "string" &&
    team.name.trim().length > 0 &&
    team.name.length <= 100 &&
    validIds(team.playerIds, 40)
  );
}

export function validExperimentalTeamRequest(
  value: unknown
): value is TeamTradeRequest {
  if (
    !value ||
    typeof value !== "object"
  ) {
    return false;
  }

  const data =
    value as Record<string, unknown>;

  return (
    validTeam(data.teamA) &&
    validTeam(data.teamB) &&
    data.teamA.id !== data.teamB.id &&
    validIds(data.a, 3) &&
    validIds(data.b, 3)
  );
}

export async function evaluateExperimentalTeamRequest(
  request: TeamTradeRequest
) {
  const unavailable = (
    reason: string
  ) => ({
    status: "unavailable" as const,
    reason,
    assessment: null,
    suggestions: [],
    officialRulingsEnabled: false,
  });

  const stored =
    await readBltiValuationSnapshot();

  const catalog =
    stored.status === "experimental"
      ? stored
      : await loadExperimentalBltiCatalog();

  if (catalog.status !== "experimental") {
    return unavailable(
      "Current BLTI valuations unavailable."
    );
  }

  const data =
    catalog as Record<string, unknown>;

  if (
    !Array.isArray(data.players) ||
    typeof data.calculatedAt !== "string"
  ) {
    return unavailable(
      "Invalid valuation catalog."
    );
  }

  const players =
    data.players as WebsiteTradePlayer[];

  const result =
    evaluateExperimentalTeamTrade(
      players,
      request.teamA,
      request.teamB,
      request.a,
      request.b,
      data.calculatedAt
    );

  if (result.status !== "calculated") {
    return unavailable(
      result.reason ??
      "Team trade evaluation unavailable."
    );
  }

  const suggestions =
    recommendExperimentalTrades(
      players,
      request.teamA,
      request.teamB,
      request.a,
      request.b,
      data.calculatedAt
    );

  return {
    ...result,
    suggestions,
    rosterSource: "user-supplied",
    rosterOwnershipVerified: false,
    historicalCalibrationVerified: false,
    officialRulingsEnabled: false,
  };
}