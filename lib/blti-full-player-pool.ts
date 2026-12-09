
import {
  reconcileBltiSeasonPool,
  type BltiYahooPoolInput,
} from "./blti-season-player-pool";

import {
  normalizeBltiPosition,
  isBltiSpecialPosition,
  type BltiSpecialPosition,
} from "./blti-special-teams-policy";

export type BltiSpecialPoolPlayer = {

  playerId: string;

  yahooPlayerKey: string;

  season: number;

  name: string;

  nflTeam: string;

  position: BltiSpecialPosition;

  identityVerified: true;
};

export function reconcileBltiFullPool(

  input: BltiYahooPoolInput,

  rosterPositions: readonly string[],

  now = Date.now()

) {

  const offensive =
    reconcileBltiSeasonPool(
      input,
      now
    );

  const issues = [...offensive.issues];

  const specialPlayers:
    BltiSpecialPoolPlayer[] = [];

  const enabledPositions = new Set(

    rosterPositions.map(
      normalizeBltiPosition
    )
  );

  const specialIds = new Set<string>();

  for (const row of input.players) {

    const position =
      normalizeBltiPosition(
        row.primaryPosition
      );

    if (

      !row.eligible ||

      position === null ||

      !isBltiSpecialPosition(position) ||

      !enabledPositions.has(position)

    ) {
      continue;
    }

    const id =
      row.yahooPlayerId.trim();

    const key =
      row.yahooPlayerKey.trim();

    const eligiblePositions =
      row.eligiblePositions.map(
        normalizeBltiPosition
      );

    if (

      !id ||

      !key ||

      !row.name.trim() ||

      !row.nflTeam.trim() ||

      !row.identityVerified ||

      row.season !== input.season ||

      specialIds.has(id) ||

      !eligiblePositions.includes(position)

    ) {

      issues.push(
        `Invalid special teams identity: ${id}.`
      );

      continue;
    }

    specialIds.add(id);

    specialPlayers.push({

      playerId: id,

      yahooPlayerKey: key,

      season: input.season,

      name: row.name.trim(),

      nflTeam: row.nflTeam,

      position,

      identityVerified: true,
    });
  }

  for (const position of ["K", "DEF"] as const) {

    if (

      enabledPositions.has(position) &&

      !specialPlayers.some(
        player => player.position === position
      )

    ) {

      issues.push(
        `Missing ${position} player pool.`
      );
    }
  }

  const ready =
    issues.length === 0;

  const players = ready

    ? [
        ...offensive.players,
        ...specialPlayers,
      ]

    : [];

  return {

    status:
      ready
        ? "ready" as const
        : "blocked" as const,

    season: input.season,

    leagueKey: input.leagueKey,

    players,

    offensivePlayers:
      ready
        ? offensive.players
        : [],

    specialPlayers:
      ready
        ? specialPlayers
        : [],

    positionCounts: {

      QB: players.filter(
        player => player.position === "QB"
      ).length,

      RB: players.filter(
        player => player.position === "RB"
      ).length,

      WR: players.filter(
        player => player.position === "WR"
      ).length,

      TE: players.filter(
        player => player.position === "TE"
      ).length,

      K: players.filter(
        player => player.position === "K"
      ).length,

      DEF: players.filter(
        player => player.position === "DEF"
      ).length,
    },

    issues: [...new Set(issues)],

    previousSeasonGradesReused: false,

    officialRulingsEnabled: false,
  };
}
