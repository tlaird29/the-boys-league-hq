
import {
  roundBltiGrade,
} from "./blti-absolute-policy";

import type {
  BltiFullPosition,
} from "./blti-special-teams-policy";

export type BltiLineupSlot =
  BltiFullPosition | "FLEX";

export type BltiLineupPlayer = {

  id: string;

  position: BltiFullPosition;

  projectedPointsPerGame: number;
};

export type BltiLineupSettings = {

  QB: number;

  RB: number;

  WR: number;

  TE: number;

  K: number;

  DEF: number;

  FLEX: number;
};

export const BLTI_DEFAULT_LINEUP:
  BltiLineupSettings = {

    QB: 1,

    RB: 2,

    WR: 2,

    TE: 1,

    K: 1,

    DEF: 1,

    FLEX: 1,
  };

export function optimizeBltiFullLineup(

  players: readonly BltiLineupPlayer[],

  settings: BltiLineupSettings

) {

  const positions = [
    "QB",
    "RB",
    "WR",
    "TE",
    "K",
    "DEF",
  ] as const;

  const slots = [
    ...positions,
    "FLEX",
  ] as const;

  if (

    slots.some(

      slot =>

        !Number.isInteger(settings[slot]) ||

        settings[slot] < 0 ||

        settings[slot] > 10
    ) ||

    slots.reduce(

      (total, slot) =>
        total + settings[slot],

      0

    ) > 30

  ) {

    throw new Error(
      "Invalid league lineup configuration."
    );
  }

  const ids = new Set<string>();

  for (const player of players) {

    if (

      !player.id.trim() ||

      ids.has(player.id) ||

      !positions.includes(player.position) ||

      !Number.isFinite(
        player.projectedPointsPerGame
      )

    ) {

      throw new Error(
        "Invalid or duplicate lineup player."
      );
    }

    ids.add(player.id);
  }

  const sorted =
    [...players].sort(

      (a, b) =>

        b.projectedPointsPerGame -
        a.projectedPointsPerGame ||

        a.id.localeCompare(b.id)
    );

  const used = new Set<string>();

  const starters: {

    playerId: string;

    slot: BltiLineupSlot;

    points: number;

  }[] = [];

  const missing: BltiLineupSlot[] = [];

  function fill(

    slot: BltiLineupSlot,

    count: number,

    eligible: (
      player: BltiLineupPlayer
    ) => boolean

  ) {

    for (let index = 0; index < count; index++) {

      const player =
        sorted.find(

          candidate =>

            !used.has(candidate.id) &&

            eligible(candidate)
        );

      if (!player) {

        missing.push(slot);

        continue;
      }

      used.add(player.id);

      starters.push({

        playerId: player.id,

        slot,

        points:
          player.projectedPointsPerGame,
      });
    }
  }

  for (const position of positions) {

    fill(

      position,

      settings[position],

      player =>
        player.position === position
    );
  }

  fill(

    "FLEX",

    settings.FLEX,

    player =>

      ["RB", "WR", "TE"]
        .includes(player.position)
  );

  return {

    points:

      roundBltiGrade(

        starters.reduce(

          (total, player) =>
            total + player.points,

          0
        )
      ),

    starters,

    missing,

    filledSlots:
      starters.length,

    bench:

      sorted

        .filter(
          player => !used.has(player.id)
        )

        .map(player => player.id),
  };
}
