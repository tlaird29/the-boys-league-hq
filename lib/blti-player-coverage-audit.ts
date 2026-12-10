
export type BltiCoveragePlayer = {
  id: string;
  season: number;
  position: string;
  grade: number | null;
  confidence:
    | "corroborated"
    | "provisional"
    | "unavailable";
};

export type BltiCoverageInput = {
  season: number;
  eligiblePlayerIds: readonly string[];
  rosteredPlayerIds: readonly string[];
  availablePlayerIds: readonly string[];
  players: readonly BltiCoveragePlayer[];
  eligiblePoolVerified: boolean;
  rosterOwnershipVerified: boolean;
  waiverPoolVerified: boolean;
};

export function auditBltiPlayerCoverage(
  input: BltiCoverageInput
) {

  const issues: string[] = [];

  const eligible =
    new Set(input.eligiblePlayerIds);

  const rostered =
    new Set(input.rosteredPlayerIds);

  const available =
    new Set(input.availablePlayerIds);

  const players =
    new Map<string, BltiCoveragePlayer>();

  if (
    !Number.isInteger(input.season) ||
    input.season < 2020 ||
    input.season > 2100
  ) {
    issues.push("Invalid season.");
  }

  if (
    !input.eligiblePoolVerified ||
    !input.rosterOwnershipVerified ||
    !input.waiverPoolVerified
  ) {
    issues.push(
      "Verified league player coverage is required."
    );
  }

  if (
    eligible.size === 0 ||
    eligible.size !==
      input.eligiblePlayerIds.length
  ) {
    issues.push(
      "Eligible player pool is empty or duplicated."
    );
  }

  if (
    rostered.size !==
      input.rosteredPlayerIds.length ||
    available.size !==
      input.availablePlayerIds.length
  ) {
    issues.push(
      "Duplicate player ownership or availability."
    );
  }

  for (const id of rostered) {

    if (available.has(id)) {
      issues.push(
        `Player is rostered and available: ${id}`
      );
    }

    if (!eligible.has(id)) {
      issues.push(
        `Ineligible rostered player: ${id}`
      );
    }
  }

  for (const id of available) {

    if (!eligible.has(id)) {
      issues.push(
        `Ineligible available player: ${id}`
      );
    }
  }

  for (const id of eligible) {

    if (
      !id.trim() ||
      (
        !rostered.has(id) &&
        !available.has(id)
      )
    ) {
      issues.push(
        `Missing ownership classification: ${id}`
      );
    }
  }

  for (const player of input.players) {

    if (players.has(player.id)) {
      issues.push(
        `Duplicate valuation: ${player.id}`
      );
      continue;
    }

    players.set(player.id, player);

    if (
      !eligible.has(player.id) ||
      player.season !== input.season
    ) {
      issues.push(
        `Invalid valuation identity: ${player.id}`
      );
    }

    if (
      !["QB", "RB", "WR", "TE", "K", "DEF"]
        .includes(player.position)
    ) {
      issues.push(
        `Unsupported position: ${player.id}`
      );
    }

    if (
      player.grade !== null &&
      (
        !Number.isFinite(player.grade) ||
        player.grade < 0 ||
        player.grade > 100
      )
    ) {
      issues.push(
        `Invalid valuation grade: ${player.id}`
      );
    }
  }

  const missing: string[] = [];
  const uncorroborated: string[] = [];

  for (const id of eligible) {

    const player = players.get(id);

    if (!player) {
      missing.push(id);
      continue;
    }

    if (
      player.grade === null ||
      player.confidence !==
        "corroborated"
    ) {
      uncorroborated.push(id);
    }
  }

  const catalogComplete =
    issues.length === 0 &&
    missing.length === 0;

  const valuationComplete =
    catalogComplete &&
    uncorroborated.length === 0;

  return {
    season: input.season,
    eligiblePlayers: eligible.size,
    rosteredPlayers: rostered.size,
    availablePlayers: available.size,
    catalogPlayers: players.size,

    catalogComplete,
    valuationComplete,

    missing,
    uncorroborated,
    issues,

    officialRulingsEnabled: false,
  };
}
