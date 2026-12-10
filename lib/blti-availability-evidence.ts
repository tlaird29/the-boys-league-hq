import type {
  StandalonePlayer,
} from "./blti-sleeper-player-source";

export function buildBltiAvailabilityEvidence(
  players: readonly StandalonePlayer[]
) {
  const seen = new Set<string>();

  return players.map(player => {
    if (seen.has(player.id)) {
      throw new Error(
        "Duplicate availability identity."
      );
    }

    seen.add(player.id);

    const injury =
      (player.injuryStatus ?? "")
        .trim()
        .toUpperCase();

    const status =
      (player.status ?? "")
        .trim()
        .toUpperCase();

    let availability:
      | "active"
      | "questionable"
      | "doubtful"
      | "unavailable"
      | "unknown" = "unknown";

    if (
      ["IR", "OUT", "PUP", "SUSP"]
        .includes(injury) ||
      [
        "INJURED RESERVE",
        "SUSPENDED",
        "RETIRED",
        "INACTIVE",
      ].includes(status)
    ) {
      availability = "unavailable";
    } else if (
      injury === "DOUBTFUL"
    ) {
      availability = "doubtful";
    } else if (
      injury === "QUESTIONABLE"
    ) {
      availability = "questionable";
    } else if (
      player.active &&
      player.team &&
      !injury
    ) {
      availability = "active";
    }

    return {
      id: player.id,
      name: player.name,
      position: player.position,
      team: player.team,
      injuryStatus: player.injuryStatus,
      rosterStatus: player.status,
      availability,
      source: "sleeper" as const,
      returnDateVerified: false,
      remainingGamesVerified: false,
      currentSeasonEligibilityVerified: false,
      officialRulingsEnabled: false,
    };
  });
}