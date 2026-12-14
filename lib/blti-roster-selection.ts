
import type {
  ProprietaryCatalog,
} from "./blti-proprietary-catalog";

export type BltiVerifiedRoster = {
  teamId: string;
  season: number;
  playerIds: readonly string[];
  ownershipVerified: boolean;
  retrievedAt: string;
};

export function buildBltiRosterSelection(
  input: {
    catalog: ProprietaryCatalog;
    rosters: readonly BltiVerifiedRoster[];
    teamId: string;
    now?: number;
  }
) {
  const unavailable = (reason: string) => ({
    status: "unavailable" as const,
    reason,
    players: [],
    unresolvedPlayerIds: [],
  });

  const now = input.now ?? Date.now();

  if (
    input.rosters.length !== 10 ||
    new Set(
      input.rosters.map(
        roster => roster.teamId
      )
    ).size !== 10
  ) {
    return unavailable(
      "Complete league roster coverage required."
    );
  }

  const ownership = new Set<string>();

  for (const roster of input.rosters) {
    const age =
      now - Date.parse(roster.retrievedAt);

    if (
      roster.season !==
        input.catalog.season ||
      roster.ownershipVerified !== true ||
      !Number.isFinite(age) ||
      age < 0 ||
      age > 48 * 3600000 ||
      !roster.teamId.trim() ||
      roster.playerIds.length === 0
    ) {
      return unavailable(
        "Roster ownership evidence is incomplete."
      );
    }

    for (const id of roster.playerIds) {
      if (!id.trim() || ownership.has(id)) {
        return unavailable(
          "Conflicting player ownership."
        );
      }

      ownership.add(id);
    }
  }

  const roster = input.rosters.find(
    team => team.teamId === input.teamId
  );

  if (!roster) {
    return unavailable(
      "Selected team was not found."
    );
  }

  const index = new Map(
    input.catalog.players.map(
      player => [player.id, player]
    )
  );

  const unresolvedPlayerIds =
    roster.playerIds.filter(id => {
      const player = index.get(id);

      return (
        !player ||
        player.grade === null ||
        player.season !== roster.season
      );
    });

  const players =
    roster.playerIds.flatMap(id => {
      const player = index.get(id);

      if (
        !player ||
        player.grade === null ||
        player.season !== roster.season
      ) {
        return [];
      }

      return [player];
    });

  return {
    status: "ready" as const,
    reason: null,
    teamId: roster.teamId,
    players,
    unresolvedPlayerIds,
  };
}
