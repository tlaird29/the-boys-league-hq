import "server-only";

import {
  loadSleeperPlayerCatalog,
} from "./blti-sleeper-player-source";

import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

export type BltiInjuryAvailability =
  | "available"
  | "questionable"
  | "doubtful"
  | "out"
  | "injured-reserve"
  | "unavailable"
  | "unknown";

export function classifyBltiInjury(
  player: StandalonePlayer
): BltiInjuryAvailability {
  const injury = (
    player.injuryStatus ?? ""
  ).trim().toLowerCase();

  const status = (
    player.status ?? ""
  ).trim().toLowerCase();

  const values = [injury, status];

  if (
    values.some(value =>
      ["ir", "injured reserve", "injured_reserve"]
        .includes(value)
    )
  ) {
    return "injured-reserve";
  }

  if (
    values.some(value =>
      ["out", "o"].includes(value)
    )
  ) {
    return "out";
  }

  if (
    values.some(value =>
      [
        "pup",
        "sus",
        "suspended",
        "nfi",
        "inactive",
        "retired",
      ].includes(value)
    )
  ) {
    return "unavailable";
  }

  if (
    values.some(value =>
      ["doubtful", "d"].includes(value)
    )
  ) {
    return "doubtful";
  }

  if (
    values.some(value =>
      ["questionable", "q"].includes(value)
    )
  ) {
    return "questionable";
  }

  if (!player.active || !player.team) {
    return "unavailable";
  }

  if (
    player.active &&
    status === "active" &&
    !injury
  ) {
    return "available";
  }

  return "unknown";
}

export function buildBltiInjuryEvidence(
  players: readonly StandalonePlayer[],
  retrievedAt: string
) {
  const records = players
    .filter(player => player.position !== "DEF")
    .map(player => ({
      playerId: player.id,
      gsisId: player.gsisId,
      yahooId: player.yahooId,
      name: player.name,
      team: player.team,
      position: player.position,
      active: player.active,
      reportedInjuryStatus: player.injuryStatus,
      reportedRosterStatus: player.status,
      availability: classifyBltiInjury(player),
      source: "sleeper" as const,
      retrievedAt,
    }));

  return {
    records,
    playerCount: records.length,
    reportedInjuryCount: records.filter(
      player => player.reportedInjuryStatus !== null
    ).length,
    unknownCount: records.filter(
      player => player.availability === "unknown"
    ).length,
    retrievedAt,
    source: "sleeper" as const,
    automaticValuationAdjustmentEnabled: false,
    officialRulingsEnabled: false,
  };
}

export async function loadBltiInjuryEvidence(
  fetcher: typeof fetch = fetch
) {
  const catalog =
    await loadSleeperPlayerCatalog(fetcher);

  return buildBltiInjuryEvidence(
    catalog.players,
    catalog.retrievedAt
  );
}
